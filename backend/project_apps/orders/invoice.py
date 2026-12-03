"""
PDF Invoice Generator for Orders
================================
Generates printable, production-grade PDF invoices from trusted backend
order records using ReportLab.
"""

from __future__ import annotations

import io
from decimal import Decimal
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from project_apps.orders.models import Order


def generate_order_invoice_pdf(order: Order) -> bytes:
    """
    Generate a professional PDF invoice for the given order.
    Returns bytes of the generated PDF document.
    """
    invoice_number = order.get_or_create_invoice_number()
    buffer = io.BytesIO()

    # 36pt margins (0.5 inch) gives 540pt usable width on 612x792 letter size
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
    )

    styles = getSampleStyleSheet()

    # Custom styles
    primary_color = colors.HexColor("#1e293b")  # slate-800
    brand_color = colors.HexColor("#4f46e5")    # indigo-600
    text_muted = colors.HexColor("#64748b")     # slate-500
    border_color = colors.HexColor("#e2e8f0")   # slate-200
    bg_light = colors.HexColor("#f8fafc")       # slate-50

    title_style = ParagraphStyle(
        "InvoiceTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=primary_color,
    )

    brand_style = ParagraphStyle(
        "BrandHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=brand_color,
    )

    meta_label_style = ParagraphStyle(
        "MetaLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=text_muted,
    )

    meta_val_style = ParagraphStyle(
        "MetaVal",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=primary_color,
    )

    address_style = ParagraphStyle(
        "AddressText",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=primary_color,
    )

    th_style = ParagraphStyle(
        "TableHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.white,
    )

    td_style = ParagraphStyle(
        "TableCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11,
        textColor=primary_color,
    )

    td_bold_style = ParagraphStyle(
        "TableCellBold",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=primary_color,
    )

    td_muted_style = ParagraphStyle(
        "TableCellMuted",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7.5,
        leading=9,
        textColor=text_muted,
    )

    footer_style = ParagraphStyle(
        "FooterNote",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        alignment=1,  # Centered
        textColor=text_muted,
    )

    elements = []

    # 1. Header (Brand & Title)
    header_data = [
        [
            Paragraph("<b>ETHIO-COMMERCE</b>", brand_style),
            Paragraph("<b>OFFICIAL INVOICE</b>", title_style),
        ],
        [
            Paragraph("Handcrafted Ethiopian Goods & Lifestyle<br/>Bole Sub-City, Addis Ababa, Ethiopia<br/>support@ethiocommerce.com | +251 911 234 567<br/>TIN: 00987654321", address_style),
            Paragraph(
                f"<b>Invoice #:</b> {invoice_number}<br/>"
                f"<b>Order #:</b> {order.order_number}<br/>"
                f"<b>Invoice Date:</b> {timezone.now().strftime('%b %d, %Y')}<br/>"
                f"<b>Order Date:</b> {order.created_at.strftime('%b %d, %Y')}",
                meta_val_style,
            ),
        ],
    ]

    header_table = Table(header_data, colWidths=[310, 230])
    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ])
    )
    elements.append(header_table)
    elements.append(Spacer(1, 12))
    elements.append(HRFlowable(width="100%", thickness=1, color=border_color, spaceAfter=14))

    # 2. Customer & Payment Details Banner
    shipping = order.shipping_address or {}
    full_name = shipping.get("full_name") or (order.user.get_full_name() if order.user else "Customer")
    line1 = shipping.get("line1", "")
    line2 = shipping.get("line2", "")
    city = shipping.get("city", "")
    state = shipping.get("state", "")
    postal_code = shipping.get("postal_code", "")
    country = shipping.get("country", "")
    phone = shipping.get("phone", "")

    addr_lines = [f"<b>{full_name}</b>"]
    if line1:
        addr_lines.append(line1)
    if line2:
        addr_lines.append(line2)
    city_state_zip = ", ".join(filter(None, [city, state, postal_code]))
    if city_state_zip:
        addr_lines.append(city_state_zip)
    if country:
        addr_lines.append(country)
    if phone:
        addr_lines.append(f"Phone: {phone}")

    # Payment badge status representation
    pay_status = order.payment_status.upper()
    pay_status_color = "#16a34a" if pay_status == "PAID" else ("#dc2626" if pay_status in ("FAILED", "CANCELLED") else "#ca8a04")

    # Check for payment transaction reference if available
    latest_payment = order.payments.order_by("-created_at").first() if hasattr(order, "payments") else None
    payment_ref = latest_payment.merchant_reference if latest_payment else "Standard Gateway"

    info_data = [
        [
            Paragraph("<b>BILLED & SHIPPED TO</b>", meta_label_style),
            Paragraph("<b>PAYMENT & FULFILLMENT STATUS</b>", meta_label_style),
        ],
        [
            Paragraph("<br/>".join(addr_lines), address_style),
            Paragraph(
                f"<b>Payment Status:</b> <font color='{pay_status_color}'><b>{pay_status}</b></font><br/>"
                f"<b>Fulfillment Status:</b> {order.fulfillment_status.upper()}<br/>"
                f"<b>Order Status:</b> {order.status.upper()}<br/>"
                f"<b>Payment Gateway:</b> Chapa (Telebirr / Cards)<br/>"
                f"<b>Transaction Ref:</b> {payment_ref}",
                address_style,
            ),
        ],
    ]

    info_table = Table(info_data, colWidths=[290, 250])
    info_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("BACKGROUND", (0, 0), (-1, -1), bg_light),
            ("BOX", (0, 0), (-1, -1), 1, border_color),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, border_color),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ])
    )
    elements.append(info_table)
    elements.append(Spacer(1, 16))

    # 3. Items Table
    # Widths: No(25), Description/SKU(265), Unit Price(75), Qty(40), Total(85) -> Total = 540
    item_rows = [
        [
            Paragraph("#", th_style),
            Paragraph("ITEM DESCRIPTION / SKU", th_style),
            Paragraph("UNIT PRICE", th_style),
            Paragraph("QTY", th_style),
            Paragraph("TOTAL", th_style),
        ]
    ]

    raw_currency = (getattr(order, "currency", None) or "ETB").strip().upper()
    display_currency = "ETB" if raw_currency in ("", "USD") else raw_currency

    def fmt_etb(value) -> str:
        num = float(value or 0)
        if num < 0:
            return f"-{display_currency} {abs(num):,.2f}"
        return f"{display_currency} {num:,.2f}"

    items = list(order.items.all())
    for idx, item in enumerate(items, 1):
        # Attribute summary if any
        attr_text = ""
        if item.variant_attributes and isinstance(item.variant_attributes, list):
            attrs = []
            for a in item.variant_attributes:
                if isinstance(a, dict):
                    attrs.extend([f"{k}: {v}" for k, v in a.items()])
                else:
                    attrs.append(str(a))
            if attrs:
                attr_text = f"<br/><font color='#64748b'>({', '.join(attrs)})</font>"

        promo_badge = ""
        if item.applied_promotion == "deal":
            promo_badge = " <font color='#e11d48'>[Deal Sale Price]</font>"
        elif item.applied_promotion == "variant_discount":
            promo_badge = " <font color='#d97706'>[Variant Discount]</font>"

        item_desc = f"<b>{item.product_name}</b>{promo_badge}<br/><font color='#94a3b8'>SKU: {item.sku}</font>{attr_text}"

        item_rows.append([
            Paragraph(str(idx), td_style),
            Paragraph(item_desc, td_style),
            Paragraph(fmt_etb(item.unit_price), td_style),
            Paragraph(str(item.quantity), td_style),
            Paragraph(fmt_etb(item.line_total), td_bold_style),
        ])

    items_table = Table(item_rows, colWidths=[25, 290, 80, 45, 100])
    items_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), primary_color),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (0, 0), (0, -1), "CENTER"),
            ("ALIGN", (2, 0), (2, -1), "RIGHT"),
            ("ALIGN", (3, 0), (3, -1), "CENTER"),
            ("ALIGN", (4, 0), (4, -1), "RIGHT"),
            ("BOX", (0, 0), (-1, -1), 1, border_color),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, border_color),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(items_table)
    elements.append(Spacer(1, 12))

    # 4. Totals Breakdown Table
    summary_rows = [
        [Paragraph("Subtotal:", td_style), Paragraph(fmt_etb(order.subtotal), td_bold_style)],
        [Paragraph("Shipping Fee:", td_style), Paragraph(fmt_etb(order.shipping_fee) if order.shipping_fee > 0 else "Free", td_style)],
    ]
    if order.discount_amount and order.discount_amount > 0:
        summary_rows.append([
            Paragraph("Total Discount:", td_style),
            Paragraph(fmt_etb(-Decimal(str(order.discount_amount))), td_style),
        ])
    if order.tax_amount and order.tax_amount > 0:
        summary_rows.append([
            Paragraph("Estimated Tax:", td_style),
            Paragraph(fmt_etb(order.tax_amount), td_style),
        ])

    final_total_style = ParagraphStyle(
        "FinalTotalStyle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=brand_color,
    )
    summary_rows.append([
        Paragraph("<b>FINAL TOTAL:</b>", final_total_style),
        Paragraph(f"<b>{fmt_etb(order.total)}</b>", final_total_style),
    ])

    summary_table = Table(summary_rows, colWidths=[130, 90])
    summary_table.setStyle(
        TableStyle([
            ("ALIGN", (0, 0), (0, -1), "RIGHT"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("LINEABOVE", (0, -1), (-1, -1), 1, border_color),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ])
    )

    # Wrap totals in a 2-column layout to align to the right side
    outer_totals_table = Table(
        [[Paragraph(f"<font color='#64748b'>All amounts displayed in {display_currency}.</font>", td_muted_style), summary_table]],
        colWidths=[320, 220],
    )
    outer_totals_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ])
    )
    elements.append(outer_totals_table)
    elements.append(Spacer(1, 24))

    # 5. Footer Notice & Legal Disclaimer
    elements.append(HRFlowable(width="100%", thickness=0.5, color=border_color, spaceAfter=8))
    elements.append(
        Paragraph(
            "Thank you for shopping with <b>Ethio-Commerce</b>! For customer inquiries, tracking assistance, "
            "or return claims, please reach out to <b>support@ethiocommerce.com</b> referencing your Order & Invoice number.",
            footer_style,
        )
    )

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
