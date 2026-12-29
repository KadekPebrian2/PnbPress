import html
import io
import urllib.parse
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import FileResponse, HTMLResponse, Response
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import get_current_user, require_roles
from ..models.models import Naskah, User
from ..services.storage_service import (
    MIME_BY_EXT,
    PRIVATE_FOLDERS,
    PUBLIC_FOLDERS,
    download_supabase_bytes,
    generate_signed_token,
    get_file_path,
    save_upload_file,
    verify_signed_token,
)

router = APIRouter(prefix="/files", tags=["Manajemen Berkas & Signed URL (Sec 5.4)"])


def _render_docx_to_html(raw_bytes: bytes, safe_name: str) -> str:
    """Konversi file .docx menjadi HTML5 read-only yang aman untuk pratinjau di browser tanpa unduhan."""
    import docx
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    document = docx.Document(io.BytesIO(raw_bytes))
    blocks: list[str] = []

    def render_runs(paragraph) -> str:
        parts: list[str] = []
        for run in paragraph.runs:
            txt = html.escape(run.text or "")
            if not txt:
                continue
            txt = txt.replace("\n", "<br/>")
            if run.bold:
                txt = f"<strong>{txt}</strong>"
            if run.italic:
                txt = f"<em>{txt}</em>"
            if run.underline:
                txt = f"<u>{txt}</u>"
            parts.append(txt)
        return "".join(parts) or html.escape(paragraph.text or "")

    for child in document.element.body.iterchildren():
        if isinstance(child, CT_P):
            p = Paragraph(child, document)
            inner = render_runs(p).strip()
            if not inner:
                blocks.append('<div class="spacer"></div>')
                continue
            style_name = (p.style.name or "").lower() if p.style else ""
            align_val = ""
            if p.alignment is not None:
                align_map = {0: "left", 1: "center", 2: "right", 3: "justify"}
                a = align_map.get(int(p.alignment), "")
                if a:
                    align_val = f' style="text-align:{a}"'
            if style_name.startswith("heading 1") or style_name == "title":
                blocks.append(f"<h1{align_val}>{inner}</h1>")
            elif style_name.startswith("heading 2") or style_name == "subtitle":
                blocks.append(f"<h2{align_val}>{inner}</h2>")
            elif style_name.startswith("heading"):
                blocks.append(f"<h3{align_val}>{inner}</h3>")
            elif "list" in style_name or "bullet" in style_name:
                blocks.append(f'<p class="list-item"{align_val}>• {inner}</p>')
            else:
                blocks.append(f"<p{align_val}>{inner}</p>")
        elif isinstance(child, CT_Tbl):
            tbl = Table(child, document)
            row_html: list[str] = []
            for r_idx, row in enumerate(tbl.rows):
                tag = "th" if r_idx == 0 else "td"
                cells_html = "".join(
                    f"<{tag}>{html.escape(cell.text.strip()).replace(chr(10), '<br/>')}</{tag}>"
                    for cell in row.cells
                )
                row_html.append(f"<tr>{cells_html}</tr>")
            if row_html:
                blocks.append(f'<div class="tbl-wrap"><table>{"".join(row_html)}</table></div>')

    body_html = "".join(blocks) if blocks else '<p class="empty">Dokumen Word tidak memiliki teks yang dapat ditampilkan.</p>'
    escaped_name = html.escape(safe_name)
    return f"""<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Pratinjau Dokumen - {escaped_name}</title>
<style>
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; padding: 20px; background: #e2e8f0; font-family: 'Segoe UI', Calibri, Arial, sans-serif; color: #0f172a; line-height: 1.65; }}
  .paper {{ max-width: 820px; margin: 0 auto; background: #ffffff; padding: 38px 46px; border-radius: 8px; box-shadow: 0 4px 18px rgba(15, 23, 42, 0.08); font-size: 14px; word-wrap: break-word; }}
  .doc-banner {{ font-size: 11.5px; color: #475569; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }}
  h1 {{ font-size: 20px; color: #0f172a; margin: 18px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }}
  h2 {{ font-size: 16.5px; color: #1e3a8a; margin: 16px 0 8px; }}
  h3 {{ font-size: 14.5px; color: #334155; margin: 12px 0 6px; }}
  p {{ margin: 0 0 10px; text-align: justify; }}
  p.list-item {{ padding-left: 18px; text-align: left; }}
  .spacer {{ height: 8px; }}
  .tbl-wrap {{ overflow-x: auto; margin: 12px 0 16px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
  th, td {{ border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; }}
  th {{ background: #f1f5f9; font-weight: 700; color: #0f172a; }}
  .empty {{ color: #64748b; font-style: italic; text-align: center; padding: 32px 0; }}
</style>
</head>
<body>
  <div class="paper">
    <div class="doc-banner">
      <span><b>Pratinjau Dokumen Word:</b> {escaped_name}</span>
      <span>Mode Hanya Lihat</span>
    </div>
    {body_html}
  </div>
</body>
</html>"""


@router.post("/upload-public-cover")
async def upload_public_cover(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("admin_pnb", "mitra")),
):
    """Unggah gambar sampul final ke bucket/folder publik untuk Katalog Web."""
    filename = await save_upload_file(file, folder="cover_final", prefix="cover_final")
    return {
        "filename": filename,
        "public_url": f"/api/v1/files/public/cover_final/{filename}",
    }


@router.get("/public/{folder}/{filename}")
def get_public_file(folder: str, filename: str):
    """Akses berkas publik (misalnya Cover Final Katalog Buku)."""
    if folder not in PUBLIC_FOLDERS:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bukan folder publik.")

    sb_file = download_supabase_bytes("public", folder, filename)
    if sb_file is not None:
        content, content_type = sb_file
        return Response(
            content=content,
            media_type=content_type,
            headers={"X-Content-Type-Options": "nosniff"},
        )

    path = get_file_path("public", folder, filename)
    return FileResponse(path, headers={"X-Content-Type-Options": "nosniff"})


@router.get("/signed-url")
def get_signed_download_url(
    folder: str = Query(..., description="naskah | mou | draft | bukti_bayar"),
    filename: str = Query(...),
    naskah_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Sec 5.4: Generate signed URL berbatas waktu untuk dokumen privat
    (hanya dapat diakses oleh pemilik naskah atau Admin/Mitra/Direktur).
    """
    if folder not in PRIVATE_FOLDERS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Folder privat tidak valid.")

    naskah = db.query(Naskah).filter(Naskah.id == naskah_id).first()
    if not naskah:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Naskah tidak ditemukan.")

    if current_user.role == "penulis" and naskah.id_penulis != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tidak berhak mengakses dokumen privat ini.")

    allowed_files = {
        f for f in (
            naskah.file_naskah_mentah,
            naskah.file_mou_admin,
            naskah.file_mou_ttd,
            naskah.file_draft_layout,
            naskah.file_draft_cover,
            naskah.file_bukti_bayar,
        )
        if f
    }
    if not filename or filename not in allowed_files:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Berkas tidak terkait dengan naskah ini.",
        )

    token = generate_signed_token("private", folder, filename, current_user.id)
    qs = urllib.parse.urlencode(
        {"folder": folder, "filename": filename, "uid": current_user.id, "token": token}
    )
    return {
        "signed_url": f"/api/v1/files/download?{qs}",
        "preview_url": f"/api/v1/files/preview?{qs}",
        "expires_in_seconds": 900,
    }


def _serve_verified_private_file(
    folder: str,
    filename: str,
    uid: str,
    token: str,
    inline: bool = False,
    render_docx_html: bool = False,
):
    """Helper terpadu verifikasi Signed URL serta pengiriman berkas Supabase / lokal."""
    if not verify_signed_token(token, "private", folder, filename, uid):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Signed URL tidak valid atau sudah kedaluwarsa.",
        )

    safe_name = Path(filename).name
    ext = Path(safe_name).suffix.lower()
    disposition = "inline" if inline else "attachment"
    base_headers = {
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
    }

    sb_file = download_supabase_bytes("private", folder, safe_name)
    if render_docx_html and ext in {".docx", ".doc"}:
        raw_bytes = sb_file[0] if sb_file is not None else get_file_path("private", folder, safe_name).read_bytes()
        try:
            return HTMLResponse(content=_render_docx_to_html(raw_bytes, safe_name), headers=base_headers)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Dokumen Word tidak dapat dipratinjau: {exc}",
            )

    if sb_file is not None:
        raw_bytes, sb_type = sb_file
        return Response(
            content=raw_bytes,
            media_type=MIME_BY_EXT.get(ext, sb_type),
            headers={**base_headers, "Content-Disposition": f'{disposition}; filename="{safe_name}"'},
        )

    path = get_file_path("private", folder, safe_name)
    return FileResponse(
        path,
        media_type=MIME_BY_EXT.get(ext),
        filename=path.name,
        content_disposition_type=disposition,
        headers=base_headers,
    )


@router.get("/preview")
def preview_private_file(
    folder: str = Query(...),
    filename: str = Query(...),
    uid: str = Query(...),
    token: str = Query(...),
):
    """Pratinjau dokumen privat secara inline (PDF, gambar, atau konversi HTML untuk .docx) tanpa mengunduh."""
    return _serve_verified_private_file(
        folder, filename, uid, token, inline=True, render_docx_html=True
    )


@router.get("/download")
def download_private_file(
    folder: str = Query(...),
    filename: str = Query(...),
    uid: str = Query(...),
    token: str = Query(...),
    inline: bool = Query(False),
):
    """Unduh (atau tampilkan inline jika inline=true) dokumen privat setelah verifikasi HMAC-SHA256."""
    return _serve_verified_private_file(
        folder, filename, uid, token, inline=inline, render_docx_html=False
    )