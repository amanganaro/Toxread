package insilico.readacross.service;

import com.itextpdf.text.*;
import com.itextpdf.text.pdf.ColumnText;
import com.itextpdf.text.pdf.PdfPCell;
import com.itextpdf.text.pdf.PdfPTable;
import com.itextpdf.text.pdf.PdfPageEventHelper;
import com.itextpdf.text.pdf.PdfWriter;
import insilico.readacross.entity.PdfRequest;
import insilico.readacross.entity.RuleDTO;
import insilico.readacross.entity.SimilarMoleculeDTO;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Base64;

/**
 * Builds the read-across PDF report.
 * The service is a stateless singleton: everything tied to a single report (document, writer,
 * request, number formatter) lives in a {@link Report} instance created per call, so concurrent
 * requests can't interfere with each other.
 */
@Service
public class PDFService {

    private static final float PAGE_WIDTH = PageSize.A4.getWidth();
    private static final float PAGE_HEIGHT = PageSize.A4.getHeight();
    private static final float MARGIN = 40f;
    private static final float MARGIN_BOTTOM = 56f;   // leaves room for the footer
    private static final float CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN;

    /** Minimum free space (pt) needed to start a rule block; otherwise it moves to the next page. */
    private static final float MIN_SPACE_FOR_RULE = 230f;
    /** Max size of structure depictions inside tables. */
    private static final float TABLE_IMG_W = 110f;
    private static final float TABLE_IMG_H = 60f;

    private static final BaseColor LIGHT_BLUE = new BaseColor(106, 142, 208);
    private static final BaseColor NAVY = new BaseColor(53, 66, 186);
    private static final BaseColor RED = new BaseColor(254, 10, 2);
    private static final BaseColor GRID = new BaseColor(221, 229, 247);
    private static final BaseColor ZEBRA = new BaseColor(246, 248, 253);
    private static final BaseColor MUTED = new BaseColor(110, 110, 120);

    private static final Font FONT = new Font(Font.FontFamily.HELVETICA, 10, Font.NORMAL);
    private static final Font FONT_BOLD = new Font(Font.FontFamily.HELVETICA, 10, Font.BOLD);
    private static final Font FONT_SMALL = new Font(Font.FontFamily.HELVETICA, 8.5f, Font.NORMAL);
    private static final Font FONT_LABEL = new Font(Font.FontFamily.HELVETICA, 9, Font.BOLD, MUTED);
    private static final Font FONT_HEADER = new Font(Font.FontFamily.HELVETICA, 9.5f, Font.BOLD, BaseColor.WHITE);
    private static final Font FONT_ENDPOINT = new Font(Font.FontFamily.HELVETICA, 15, Font.BOLD, NAVY);
    private static final Font FONT_SECTION = new Font(Font.FontFamily.HELVETICA, 13, Font.BOLD, NAVY);
    private static final Font FONT_RULE = new Font(Font.FontFamily.HELVETICA, 12, Font.BOLD, NAVY);
    private static final Font FONT_NO_RULE = new Font(Font.FontFamily.HELVETICA, 12, Font.BOLD, RED);
    private static final Font FONT_TITLE = new Font(Font.FontFamily.HELVETICA, 18, Font.BOLD, LIGHT_BLUE);
    private static final Font FONT_FOOTER = new Font(Font.FontFamily.HELVETICA, 8, Font.NORMAL, MUTED);

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    /** Logo bytes are read once; a fresh Image is created from them for each report. */
    private final byte[] logoBytes;

    public PDFService() {
        try (InputStream in = PDFService.class.getResourceAsStream("/flask.png")) {
            if (in == null) {
                throw new IllegalStateException("Resource /flask.png not found");
            }
            logoBytes = in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Unable to load /flask.png", e);
        }
    }

    public String writeReport(PdfRequest request) throws DocumentException, IOException {
        return Base64.getEncoder().encodeToString(new Report(request).build());
    }

    /** Per-call state and page writers. */
    private final class Report {
        private final PdfRequest request;
        private final Document document = new Document(PageSize.A4, MARGIN, MARGIN, MARGIN, MARGIN_BOTTOM);
        private final ByteArrayOutputStream out = new ByteArrayOutputStream();
        /** DecimalFormat is not thread-safe, so each report gets its own. */
        private final DecimalFormat decimal;
        private final String generatedOn = DATE_FORMAT.format(LocalDate.now());
        private PdfWriter writer;

        Report(PdfRequest request) {
            this.request = request;
            DecimalFormatSymbols symbols = new DecimalFormatSymbols();
            symbols.setDecimalSeparator('.');
            this.decimal = new DecimalFormat("#0.000", symbols);
        }

        byte[] build() throws DocumentException, IOException {
            writer = PdfWriter.getInstance(document, out);
            writer.setPageEvent(new Footer(request.getEndpoint(), generatedOn));
            document.open();
            try {
                writeFirstPage();
                writeOverallResultsPage();
                writeSimilarityPage();
                writeRulesPage();
            } finally {
                document.close();
            }
            return out.toByteArray();
        }

        private void writeFirstPage() throws DocumentException, IOException {
            Image logo = Image.getInstance(logoBytes);
            logo.scaleToFit(260, 260);
            logo.setAlignment(Element.ALIGN_CENTER);

            Paragraph title1 = centered("Report of read across", FONT_TITLE);
            title1.setSpacingBefore(30f);
            Paragraph title2 = centered("for endpoint " + nz(request.getEndpoint()), FONT_TITLE);
            title2.setSpacingBefore(6f);
            Paragraph smiles = centered(nz(request.getMolecule().getSmiles()), FONT);
            smiles.setSpacingBefore(6f);

            float top = PAGE_HEIGHT - PAGE_HEIGHT / 7;
            ColumnText header = new ColumnText(writer.getDirectContent());
            header.setSimpleColumn(MARGIN, MARGIN_BOTTOM + 60, PAGE_WIDTH - MARGIN, top);
            header.addElement(logo);
            header.addElement(title1);
            header.addElement(title2);
            header.addElement(smiles);
            header.go();

            ColumnText footer = new ColumnText(writer.getDirectContent());
            footer.setSimpleColumn(MARGIN, MARGIN, PAGE_WIDTH - MARGIN, MARGIN + 30);
            footer.addElement(centered("Report generated on " + generatedOn, FONT));
            footer.go();
        }

        private void writeOverallResultsPage() throws DocumentException, IOException {
            addPageTitle("Endpoint results");

            // Summary: structure on the left, key facts on the right
            PdfPTable summary = newTable(0.42f, 0.58f);

            Image mol = decodeImage(request.getMolecule().getImage());
            mol.scaleToFit(190, 150);
            PdfPCell molCell = new PdfPCell(mol, false);
            molCell.setBorderColor(GRID);
            molCell.setBorderWidth(1f);
            molCell.setPadding(10f);
            molCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            molCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            summary.addCell(molCell);

            PdfPTable facts = new PdfPTable(new float[]{0.38f, 0.62f});
            facts.setWidthPercentage(100);
            PdfPCell endpointCell = new PdfPCell(new Phrase(nz(request.getEndpoint()), FONT_ENDPOINT));
            endpointCell.setColspan(2);
            endpointCell.setBorder(Rectangle.NO_BORDER);
            endpointCell.setPaddingBottom(10f);
            facts.addCell(endpointCell);
            addFact(facts, "SMILES", request.getMolecule().getSmiles());
            addFact(facts, "Molecular weight", formatNumber(request.getMolecule().getMw()));
            addFact(facts, "LogP", formatNumber(request.getMolecule().getLogP()));

            PdfPCell factsCell = new PdfPCell(facts);
            factsCell.setBorder(Rectangle.NO_BORDER);
            factsCell.setPaddingLeft(16f);
            factsCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            summary.addCell(factsCell);
            summary.setSpacingAfter(22f);
            document.add(summary);

            // Prediction: the text has one item per line, blank lines separate groups
            addSectionTitle("Prediction");
            Paragraph prediction = new Paragraph();
            prediction.setLeading(14f);
            String[] lines = nz(request.getPrediction()).split("\\R");
            for (int i = 0; i < lines.length; i++) {
                if (i > 0) prediction.add(Chunk.NEWLINE);
                prediction.add(new Chunk(lines[i], i == 0 ? FONT_BOLD : FONT));
            }
            PdfPCell box = new PdfPCell();
            box.addElement(prediction);
            box.setBackgroundColor(ZEBRA);
            box.setBorder(Rectangle.LEFT);
            box.setBorderColor(NAVY);
            box.setBorderWidthLeft(3f);
            box.setPadding(12f);
            box.setPaddingTop(8f);
            PdfPTable boxTable = newTable(1f);
            boxTable.addCell(box);
            document.add(boxTable);
        }

        private void writeSimilarityPage() throws DocumentException, IOException {
            addPageTitle("Similar molecules");

            PdfPTable table = newTable(1.5f, 1.1f, 2.4f, 0.9f, 1.3f);
            addHeader(table, "Structure", "CAS", "SMILES", "Similarity", "Experimental value");

            for (SimilarMoleculeDTO sim : request.getSimilarMolecules()) {
                table.addCell(imageCell(sim.getMolecule().getImage()));
                table.addCell(textCell(sim.getMolecule().getCas(), FONT, Element.ALIGN_CENTER));
                table.addCell(textCell(sim.getMolecule().getSmiles(), FONT_SMALL, Element.ALIGN_LEFT));
                table.addCell(textCell(decimal.format(sim.getSimilarity()), FONT, Element.ALIGN_CENTER));
                table.addCell(textCell(sim.getExpValueFormatted(), FONT, Element.ALIGN_CENTER));
            }

            document.add(table);
        }

        private void writeRulesPage() throws DocumentException, IOException {
            addPageTitle("Rules (structural alerts)");

            boolean first = true;

            if(request.getRules().isEmpty()){
                Paragraph prediction = new Paragraph("No rules found for this molecule with this endpoint", FONT_NO_RULE);
                prediction.setLeading(14f);
                prediction.setSpacingAfter(22f);
                document.add(prediction);
            }

            for (RuleDTO rule : request.getRules()) {
                // Don't leave a rule heading stranded at the bottom of a page
                if (!first && writer.getVerticalPosition(true) - document.bottom() < MIN_SPACE_FOR_RULE) {
                    document.newPage();
                }
                first = false;

                // Heading + structure/description, kept together on one page
                PdfPTable block = newTable(0.35f, 0.65f);
                block.setKeepTogether(true);

                PdfPCell name = new PdfPCell(new Phrase(nz(rule.getName()), FONT_RULE));
                name.setColspan(2);
                name.setBorder(Rectangle.BOTTOM);
                name.setBorderColor(NAVY);
                name.setBorderWidthBottom(1.5f);
                name.setPaddingBottom(6f);
                block.addCell(name);

                PdfPCell desc = new PdfPCell(richText(rule.getDescription()));
                if (rule.getImage() != null) {
                    Image img = decodeImage(rule.getImage());
                    img.scaleToFit(150, 100);
                    PdfPCell imgCell = new PdfPCell(img, false);
                    imgCell.setBorder(Rectangle.NO_BORDER);
                    imgCell.setPadding(8f);
                    imgCell.setHorizontalAlignment(Element.ALIGN_CENTER);
                    imgCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
                    block.addCell(imgCell);
                } else {
                    desc.setColspan(2);   // no structure: let the description use the full width
                }
                desc.setBorder(Rectangle.NO_BORDER);
                desc.setPadding(8f);
                desc.setLeading(0, 1.3f);
                desc.setVerticalAlignment(Element.ALIGN_MIDDLE);
                block.addCell(desc);

                block.setSpacingBefore(10f);
                block.setSpacingAfter(6f);
                document.add(block);

                PdfPTable table = newTable(1.5f, 1.2f, 1f, 1.5f);
                addHeader(table, "Structure", "CAS", "Similarity", "Experimental value");

                for (SimilarMoleculeDTO sim : rule.getSimilarMolecules()) {
                    table.addCell(imageCell(sim.getMolecule().getImage()));
                    table.addCell(textCell(sim.getMolecule().getCas(), FONT, Element.ALIGN_CENTER));
                    table.addCell(textCell(decimal.format(sim.getSimilarity()), FONT, Element.ALIGN_CENTER));
                    table.addCell(textCell(sim.getExpValueFormatted(), FONT, Element.ALIGN_CENTER));
                }

                table.setSpacingAfter(18f);
                document.add(table);
            }
        }

        // ---- layout helpers ----

        private void addPageTitle(String title) throws DocumentException {
            document.newPage();
            Paragraph p = centered(title, FONT_TITLE);
            p.setSpacingAfter(18f);
            document.add(p);
        }

        private void addSectionTitle(String title) throws DocumentException {
            Paragraph p = new Paragraph(title, FONT_SECTION);
            p.setSpacingAfter(8f);
            document.add(p);
        }

        private String formatNumber(Double value) {
            return value == null ? "-" : decimal.format(value);
        }
    }

    /** Running footer on every page except the cover: endpoint and date on the left, page number on the right. */
    private static final class Footer extends PdfPageEventHelper {
        private final String left;

        Footer(String endpoint, String date) {
            this.left = "Read-across report · " + nz(endpoint) + " · " + date;
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            if (writer.getPageNumber() == 1) {
                return;
            }
            float y = document.bottom() - 24;
            var cb = writer.getDirectContent();
            cb.saveState();
            cb.setColorStroke(GRID);
            cb.setLineWidth(0.75f);
            cb.moveTo(document.left(), y + 12);
            cb.lineTo(document.right(), y + 12);
            cb.stroke();
            cb.restoreState();
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase(left, FONT_FOOTER), document.left(), y, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_RIGHT,
                    new Phrase("Page " + writer.getPageNumber(), FONT_FOOTER), document.right(), y, 0);
        }
    }

    // ---- stateless helpers ----

    /** Full-content-width table with relative column widths. */
    private static PdfPTable newTable(float... relativeWidths) throws DocumentException {
        PdfPTable table = new PdfPTable(relativeWidths.length);
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);
        table.setTotalWidth(CONTENT_WIDTH);
        table.setLockedWidth(true);
        table.setWidths(relativeWidths);
        table.setHorizontalAlignment(Element.ALIGN_CENTER);
        return table;
    }

    /** Coloured header row, repeated automatically when the table continues on the next page. */
    private static void addHeader(PdfPTable table, String... labels) {
        for (String label : labels) {
            PdfPCell cell = new PdfPCell(new Phrase(label, FONT_HEADER));
            cell.setBackgroundColor(NAVY);
            cell.setBorder(Rectangle.NO_BORDER);
            cell.setHorizontalAlignment(Element.ALIGN_CENTER);
            cell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            cell.setPaddingTop(6f);
            cell.setPaddingBottom(7f);
            table.addCell(cell);
        }
        table.setHeaderRows(1);
    }

    private static void addFact(PdfPTable facts, String label, String value) {
        PdfPCell l = new PdfPCell(new Phrase(label, FONT_LABEL));
        PdfPCell v = new PdfPCell(new Phrase(nz(value), FONT));
        for (PdfPCell c : new PdfPCell[]{l, v}) {
            c.setBorder(Rectangle.BOTTOM);
            c.setBorderColor(GRID);
            c.setPaddingTop(5f);
            c.setPaddingBottom(7f);
            c.setVerticalAlignment(Element.ALIGN_MIDDLE);
            facts.addCell(c);
        }
    }

    private static PdfPCell textCell(String text, Font font, int align) {
        PdfPCell cell = bodyCell(new PdfPCell(new Phrase(nz(text), font)));
        cell.setHorizontalAlignment(align);
        return cell;
    }

    private static PdfPCell imageCell(String base64) throws BadElementException, IOException {
        if (base64 == null) {
            return textCell("-", FONT, Element.ALIGN_CENTER);
        }
        Image img = decodeImage(base64);
        img.scaleToFit(TABLE_IMG_W, TABLE_IMG_H);
        PdfPCell cell = bodyCell(new PdfPCell(img, false));
        cell.setHorizontalAlignment(Element.ALIGN_CENTER);
        return cell;
    }

    /** Body row look: thin separator line and comfortable padding. */
    private static PdfPCell bodyCell(PdfPCell cell) {
        cell.setBorder(Rectangle.BOTTOM);
        cell.setBorderColor(GRID);
        cell.setBorderWidthBottom(0.75f);
        cell.setPadding(6f);
        cell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        return cell;
    }

    private static Paragraph centered(String text, Font font) {
        Paragraph p = new Paragraph(text, font);
        p.setAlignment(Element.ALIGN_CENTER);
        return p;
    }

    /** Some descriptions contain simple HTML: &lt;b&gt;…&lt;/b&gt; becomes bold, &lt;br&gt; a line break, other tags are dropped. */
    private static Phrase richText(String html) {
        Phrase phrase = new Phrase();
        String text = nz(html).replaceAll("(?i)<br\\s*/?>", "\n");
        boolean bold = false;
        for (String part : text.split("(?i)(?=<\\/?b>)|(?<=<b>)|(?<=</b>)")) {
            if (part.equalsIgnoreCase("<b>")) {
                bold = true;
            } else if (part.equalsIgnoreCase("</b>")) {
                bold = false;
            } else {
                String clean = part.replaceAll("<[^>]+>", "");
                if (!clean.isEmpty()) {
                    phrase.add(new Chunk(clean, bold ? FONT_BOLD : FONT));
                }
            }
        }
        return phrase;
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }

    /** Decodes a base64 depiction, trimming the white margin around the drawing so it can be shown larger. */
    private static Image decodeImage(String base64) throws BadElementException, IOException {
        byte[] bytes = Base64.getDecoder().decode(base64);
        return Image.getInstance(trimWhitespace(bytes));
    }

    private static byte[] trimWhitespace(byte[] png) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(png));
            if (img == null) {
                return png;
            }
            int w = img.getWidth(), h = img.getHeight();
            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int argb = img.getRGB(x, y);
                    int a = argb >>> 24, r = (argb >> 16) & 0xff, g = (argb >> 8) & 0xff, b = argb & 0xff;
                    if (a > 16 && (r < 245 || g < 245 || b < 245)) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxX < 0) {
                return png; // blank image
            }
            int pad = 8;
            minX = Math.max(0, minX - pad);
            minY = Math.max(0, minY - pad);
            maxX = Math.min(w - 1, maxX + pad);
            maxY = Math.min(h - 1, maxY + pad);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(img.getSubimage(minX, minY, maxX - minX + 1, maxY - minY + 1), "png", out);
            return out.toByteArray();
        } catch (IOException | RuntimeException e) {
            return png; // fall back to the original image
        }
    }
}
