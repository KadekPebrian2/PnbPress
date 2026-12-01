import logging
import smtplib
from email.message import EmailMessage
from ..core.config import settings

logger = logging.getLogger("pnb_press.email")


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
    body = (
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
        msg.set_content(body)

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Gagal mengirim email SMTP white-label: %s", exc)
        return False
