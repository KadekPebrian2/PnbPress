from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import get_current_user, require_roles
from ..models.models import Naskah, User
from ..services.storage_service import (
    PRIVATE_FOLDERS,
    PUBLIC_FOLDERS,
    download_supabase_bytes,
    generate_signed_token,
    get_file_path,
    save_upload_file,
    verify_signed_token,
)

router = APIRouter(prefix="/files", tags=["Manajemen Berkas & Signed URL (Sec 5.4)"])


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
    return {
        "signed_url": f"/api/v1/files/download?folder={folder}&filename={filename}&uid={current_user.id}&token={token}",
        "expires_in_seconds": 900,
    }


@router.get("/download")
def download_private_file(
    folder: str = Query(...),
    filename: str = Query(...),
    uid: str = Query(...),
    token: str = Query(...),
):
    """Unduh dokumen privat setelah verifikasi tanda tangan HMAC-SHA256 Signed URL."""
    if not verify_signed_token(token, "private", folder, filename, uid):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Signed URL tidak valid atau sudah kedaluwarsa.",
        )

    safe_name = Path(filename).name
    sb_file = download_supabase_bytes("private", folder, safe_name)
    if sb_file is not None:
        content, content_type = sb_file
        return Response(
            content=content,
            media_type=content_type,
            headers={
                "Content-Disposition": f'inline; filename="{safe_name}"',
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "no-store",
            },
        )

    path = get_file_path("private", folder, safe_name)
    return FileResponse(
        path,
        filename=path.name,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )