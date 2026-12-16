package insilico.readacross.service;

import com.itextpdf.text.*;
import com.itextpdf.text.pdf.ColumnText;
import com.itextpdf.text.pdf.PdfPCell;
import com.itextpdf.text.pdf.PdfPTable;
import com.itextpdf.text.pdf.PdfWriter;
import insilico.readacross.entity.PdfRequest;
import insilico.readacross.entity.RuleDTO;
import insilico.readacross.entity.SimilarMoleculeDTO;
import org.springframework.stereotype.Service;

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
    private static final float MARGIN = 36f;
    private static final float CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN;

    private static final BaseColor LIGHT_BLUE = new BaseColor(106, 142, 208);
    private static final BaseColor SEPARATOR = new BaseColor(221, 229, 247);

    private static final Font FONT = new Font(Font.FontFamily.HELVETICA, 10, Font.NORMAL);
    private static final Font FONT_BOLD = new Font(Font.FontFamily.HELVETICA, 10, Font.BOLD);
    private static final Font FONT_BIG = new Font(Font.FontFamily.HELVETICA, 12, Font.BOLD);
    private static final Font FONT_TITLE = new Font(Font.FontFamily.HELVETICA, 18, Font.BOLD, LIGHT_BLUE);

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
        private final Document document = new Document(PageSize.A4);
        private final ByteArrayOutputStream out = new ByteArrayOutputStream();
        /** DecimalFormat is not thread-safe, so each report gets its own. */
        private final DecimalFormat decimal;
        private PdfWriter writer;

        Report(PdfRequest request) {
            this.request = request;
            DecimalFormatSymbols symbols = new DecimalFormatSymbols();
            symbols.setDecimalSeparator('.');
            this.decimal = new DecimalFormat("#0.000", symbols);
        }

        byte[] build() throws DocumentException, IOException {
            writer = PdfWriter.getInstance(document, out);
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
            PdfPCell logoCell = new PdfPCell(Image.getInstance(logoBytes), true);
            logoCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            logoCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            logoCell.setBorderColor(BaseColor.WHITE);

            PdfPTable logoTable = new PdfPTable(1);
            logoTable.addCell(logoCell);
            logoTable.setTotalWidth(PAGE_WIDTH);
            logoTable.setHorizontalAlignment(Element.ALIGN_CENTER);

            Paragraph title1 = centered("Virtual screening report of endocrine", FONT_TITLE);
            title1.setSpacingBefore(20f);
            Paragraph title2 = centered("disruption modes of action.", FONT_TITLE);
            title2.setSpacingBefore(10f);

            float top = PAGE_HEIGHT - PAGE_HEIGHT / 8;
            ColumnText header = new ColumnText(writer.getDirectContent());
            header.setSimpleColumn(MARGIN, top - logoTable.getTotalHeight() - 50, PAGE_WIDTH - MARGIN, top);
            header.addElement(logoTable);
            header.addElement(title1);
            header.addElement(title2);
            header.go();

            ColumnText footer = new ColumnText(writer.getDirectContent());
            footer.setSimpleColumn(MARGIN, MARGIN, PAGE_WIDTH - MARGIN, 72);
            footer.addElement(centered("\n Report generated on " + DATE_FORMAT.format(LocalDate.now()), FONT));
            footer.go();
        }

        private void writeOverallResultsPage() throws DocumentException, IOException {
            addPageTitle("Endpoint results");

            PdfPTable table = newTable(0.3f, 0.7f);

            PdfPCell molCell = new PdfPCell(decodeImage(request.getMolecule().getImage()), true);
            molCell.setBorderColor(BaseColor.WHITE);
            molCell.setBorderWidth(0);
            molCell.setBorderWidthBottom(3);
            molCell.setPaddingTop(10f);
            molCell.setPaddingBottom(10f);
            molCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
            table.addCell(molCell);

            table.addCell(textCell(request.getEndpoint(), FONT_BIG));
            addRow(table, "Prediction", request.getPrediction(), FONT);
            addRow(table, "SMILES", request.getMolecule().getSmiles(), FONT);
            addRow(table, "Molecular weight", decimal.format(request.getMolecule().getMw()), FONT);
            addRow(table, "LogP", decimal.format(request.getMolecule().getLogP()), FONT);

            addTable(table);
        }

        private void writeSimilarityPage() throws DocumentException, IOException {
            addPageTitle("Similar molecules");

            PdfPTable table = newTable(1, 1, 1, 1, 1);
            addHeader(table, "Structure", "CAS", "SMILES", "Similarity", "Experimental value");

            for (SimilarMoleculeDTO sim : request.getSimilarMolecules()) {
                table.addCell(imageCell(sim.getMolecule().getImage()));
                table.addCell(textCell(sim.getMolecule().getCas(), FONT));
                table.addCell(textCell(sim.getMolecule().getSmiles(), FONT));
                table.addCell(textCell(decimal.format(sim.getSimilarity()), FONT));
                table.addCell(textCell(sim.getExpValueFormatted(), FONT));
            }

            addTable(table);
        }

        private void writeRulesPage() throws DocumentException, IOException {
            addPageTitle("Rules (structural alerts)");

            for (RuleDTO rule : request.getRules()) {
                document.add(spaced(new Paragraph(rule.getName(), FONT_BIG)));
                document.add(spaced(new Paragraph(rule.getDescription(), FONT)));
                if (rule.getImage() != null) {
                    document.add(decodeImage(rule.getImage()));
                }
                document.add(spaced(new Paragraph()));

                PdfPTable table = newTable(1, 1, 1, 1);
                addHeader(table, "Structure", "CAS", "Similarity", "Experimental value");

                for (SimilarMoleculeDTO sim : rule.getSimilarMolecules()) {
                    table.addCell(imageCell(sim.getMolecule().getImage()));
                    table.addCell(textCell(sim.getMolecule().getCas(), FONT));
                    table.addCell(textCell(decimal.format(sim.getSimilarity()), FONT));
                    table.addCell(textCell(sim.getExpValueFormatted(), FONT));
                }

                addTable(table);
            }
        }

        // ---- layout helpers ----

        private void addPageTitle(String title) throws DocumentException {
            document.newPage();
            Paragraph p = centered(title, FONT_TITLE);
            p.setSpacingAfter(12f);
            document.add(p);
        }

        private void addTable(PdfPTable table) throws DocumentException {
            table.setSpacingAfter(15f);
            document.add(table);
        }
    }

    // ---- stateless helpers ----

    /** Full-content-width table; relative column widths. */
    private static PdfPTable newTable(float... relativeWidths) throws DocumentException {
        PdfPTable table = new PdfPTable(relativeWidths.length);
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);
        table.setTotalWidth(CONTENT_WIDTH);
        table.setLockedWidth(true);
        table.setWidths(relativeWidths);
        table.setHorizontalAlignment(Element.ALIGN_CENTER);
        return table;
    }

    private static void addHeader(PdfPTable table, String... labels) {
        for (String label : labels) {
            table.addCell(textCell(label, FONT_BOLD));
        }
    }

    private static void addRow(PdfPTable table, String label, String value, Font valueFont) {
        table.addCell(textCell(label, FONT_BOLD));
        table.addCell(textCell(value, valueFont));
    }

    private static PdfPCell textCell(String text, Font font) {
        return styled(new PdfPCell(centered(text, font)));
    }

    private static PdfPCell imageCell(String base64) throws BadElementException, IOException {
        return styled(new PdfPCell(decodeImage(base64), true));
    }

    /** Common cell look: only a thick light-blue bottom border, small vertical padding. */
    private static PdfPCell styled(PdfPCell cell) {
        cell.setBorderColor(SEPARATOR);
        cell.setBorderWidth(0);
        cell.setBorderWidthBottom(3);
        cell.setPaddingTop(2f);
        cell.setPaddingBottom(2f);
        cell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        return cell;
    }

    private static Paragraph centered(String text, Font font) {
        Paragraph p = new Paragraph(text, font);
        p.setAlignment(Element.ALIGN_CENTER);
        return p;
    }

    private static Paragraph spaced(Paragraph p) {
        p.setSpacingAfter(12f);
        return p;
    }

    private static Image decodeImage(String base64) throws BadElementException, IOException {
        return Image.getInstance(Base64.getDecoder().decode(base64));
    }
}
