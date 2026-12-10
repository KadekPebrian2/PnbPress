import logging
import smtplib
from email.message import EmailMessage
from typing import Dict, Optional
from ..core.config import settings

logger = logging.getLogger("pnb_press.email")


def _build_html_template(
    recipient_name: str,
    title: str,
    intro_text: str,
    details: Dict[str, str],
    action_note: str,
) -> str:
    rows_html = "".join(
        f"""
        <tr>
            <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0; color:#64748b; width:38%;"><strong>{label}</strong></td>
            <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0; color:#0f172a;">{value}</td>
        </tr>
        """
        for label, value in details.items()
    )

    return f"""
    <!DOCTYPE html>
    <html lang="id">
    <head><meta charset="UTF-8"></head>
    <body style="margin:0; padding:0; background-color:#f1f5f9; font-family:Arial, Helvetica, sans-serif; color:#1e293b;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 16px;">
            <tr>
                <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px; background:#ffffff; border-radius:8px; overflow:hidden; border:1px solid #e2e8f0;">
                        <tr>
                            <td style="background-color:#0f2b5b; padding:22px 28px;">
                                <h1 style="margin:0; font-size:20px; color:#ffffff; letter-spacing:0.5px;">PNB PRESS</h1>
                                <p style="margin:4px 0 0; font-size:12px; color:#cbd5e1;">Unit Penerbitan Politeknik Negeri Bali</p>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding:28px;">
                                <h2 style="margin:0 0 14px; font-size:18px; color:#0f2b5b;">{title}</h2>
                                <p style="margin:0 0 14px; font-size:14px; line-height:1.6;">Yth. <strong>{recipient_name}</strong>,</p>
                                <p style="margin:0 0 16px; font-size:14px; line-height:1.6;">{intro_text}</p>

                                <table width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; font-size:13px;">
                                    {rows_html}
                                </table>

                                <p style="margin:0 0 22px; font-size:14px; line-height:1.6;">{action_note}</p>

                                <p style="margin:0; font-size:13px; color:#475569; line-height:1.6;">
                                    Hormat kami,<br>
                                    <strong>Sekretariat Redaksi PNB Press</strong><br>
                                    Gedung P3M, Politeknik Negeri Bali<br>
                                    Email: {settings.MAIL_FROM_EMAIL}
                                </p>
                            </td>
                        </tr>
                        <tr>
                            <td style="background:#f8fafc; padding:14px 28px; text-align:center; font-size:11px; color:#64748b; border-top:1px solid #e2e8f0;">
                                Pesan ini dikirim secara otomatis oleh Sistem Penerbitan PNB Press &bull; Politeknik Negeri Bali.
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def _dispatch_white_label_email(
    recipient_email: str,
    subject: str,
    plain_body: str,
    html_body: str,
) -> bool:
    if not settings.SMTP_ENABLED or not settings.SMTP_PASSWORD:
        logger.info(
            "[WHITE-LABEL EMAIL MOCK] To=%s | From=%s <%s> | Subject=%s",
            recipient_email,
            settings.MAIL_FROM_NAME,
            settings.MAIL_FROM_EMAIL,
            subject,
        )
        return True

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM_EMAIL}>"
        msg["To"] = recipient_email
        msg.set_content(plain_body)
        msg.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Gagal mengirim email SMTP white-label: %s", exc)
        return False


def send_white_label_draft_notification(
    recipient_email: str,
    recipient_name: str,
    kode_referensi: str,
    judul_naskah: str,
) -> bool:
    """
    FR-08: Kirim notifikasi email otomatis ke Penulis saat draft layout & cover selesai.
    Identitas pengirim bersifat white-label atas nama resmi 'PNB Press - Politeknik Negeri Bali',
    tanpa mencantumkan identitas Mitra Percetakan (Deepublish).
    """
    subject = f"[PNB Press] Draft Layout & Cover Siap Ditinjau ({kode_referensi})"
    plain_body = (
        f"Yth. {recipient_name},\n\n"
        f"Salam literasi vokasi dari PNB Press Politeknik Negeri Bali.\n\n"
        f"Dengan ini kami informasikan bahwa draf tata letak (layout) dan desain sampul (cover) "
        f"untuk naskah Anda:\n"
        f"  - Kode Referensi : {kode_referensi}\n"
        f"  - Judul Buku     : {judul_naskah}\n\n"
        f"Telah selesai diproses oleh Tim Editorial & Produksi PNB Press.\n"
        f"Silakan masuk ke Author Portal PNB Press pada menu 'Tinjauan Draft' untuk melakukan "
        f"pratinjau, mengajukan catatan revisi, atau menekan tombol ACC (Setujui Draft).\n\n"
        f"Hormat kami,\n"
        f"Sekretariat Redaksi PNB Press\n"
        f"Gedung P3M, Politeknik Negeri Bali\n"
        f"Email: {settings.MAIL_FROM_EMAIL}"
    )

    html_body = _build_html_template(
        recipient_name=recipient_name,
        title="Draft Layout & Cover Siap Ditinjau",
        intro_text=(
            "Salam literasi vokasi dari PNB Press Politeknik Negeri Bali. "
            "Dengan ini kami informasikan bahwa draf tata letak (layout) dan desain sampul (cover) "
            "untuk naskah Anda telah selesai diproses oleh Tim Editorial & Produksi PNB Press:"
        ),
        details={
            "Kode Referensi": kode_referensi,
            "Judul Buku": judul_naskah,
            "Status Saat Ini": "Menunggu Tinjauan / ACC Penulis",
        },
        action_note=(
            "Silakan masuk ke <strong>Author Portal PNB Press</strong> pada menu "
            "<strong>'Tinjauan Draft'</strong> untuk melakukan pratinjau, mengajukan catatan revisi, "
            "atau menekan tombol <strong>ACC (Setujui Draft)</strong>."
        ),
    )

    return _dispatch_white_label_email(recipient_email, subject, plain_body, html_body)


def send_white_label_status_notification(
    recipient_email: str,
    recipient_name: str,
    kode_referensi: str,
    judul_naskah: str,
    status_label: str,
    catatan_editor: str = "-",
) -> bool:
    """
    Notifikasi email white-label PNB Press untuk pembaruan status umum naskah
    (misal: Naskah Diterima, Perlu Revisi, Proses ISBN, atau Terbit).
    """
    subject = f"[PNB Press] Pembaruan Status Naskah: {status_label} ({kode_referensi})"
    plain_body = (
        f"Yth. {recipient_name},\n\n"
        f"Terdapat pembaruan status pengajuan naskah Anda di PNB Press:\n"
        f"  - Kode Referensi : {kode_referensi}\n"
        f"  - Judul Buku     : {judul_naskah}\n"
        f"  - Status Terbaru : {status_label}\n"
        f"  - Catatan        : {catatan_editor}\n\n"
        f"Silakan pantau perkembangan lengkapnya melalui Author Portal PNB Press.\n\n"
        f"Hormat kami,\n"
        f"Sekretariat Redaksi PNB Press\n"
        f"Gedung P3M, Politeknik Negeri Bali"
    )

    html_body = _build_html_template(
        recipient_name=recipient_name,
        title=f"Status Naskah: {status_label}",
        intro_text="Terdapat pembaruan status pada pengajuan naskah buku Anda di PNB Press:",
        details={
            "Kode Referensi": kode_referensi,
            "Judul Buku": judul_naskah,
            "Status Terbaru": status_label,
            "Catatan Redaksi": catatan_editor,
        },
        action_note="Silakan masuk ke <strong>Author Portal PNB Press</strong> untuk melihat detail tahapan penerbitan Anda.",
    )

    return _dispatch_white_label_email(recipient_email, subject, plain_body, html_body)