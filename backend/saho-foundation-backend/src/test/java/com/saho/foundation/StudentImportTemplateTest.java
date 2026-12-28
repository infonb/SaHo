package com.saho.foundation;

import com.saho.foundation.entity.AcademicYear;
import com.saho.foundation.entity.CasteMaster;
import com.saho.foundation.entity.ClassMaster;
import com.saho.foundation.entity.DistrictMaster;
import com.saho.foundation.entity.MandalMaster;
import com.saho.foundation.entity.RelationshipMaster;
import com.saho.foundation.entity.SchoolMaster;
import com.saho.foundation.entity.StateMaster;
import com.saho.foundation.repository.AcademicYearRepository;
import com.saho.foundation.repository.CasteRepository;
import com.saho.foundation.repository.ClassRepository;
import com.saho.foundation.repository.DistrictRepository;
import com.saho.foundation.repository.MandalRepository;
import com.saho.foundation.repository.RelationshipRepository;
import com.saho.foundation.repository.SchoolRepository;
import com.saho.foundation.repository.StateRepository;
import com.saho.foundation.service.impl.StudentImportService;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.DataValidation;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class StudentImportTemplateTest {

    @Test
    void generatedTemplateHasNoHeaderFiltersAndKeepsStudentColumnsAndPrintArea() throws Exception {
        StateRepository states = mock(StateRepository.class);
        DistrictRepository districts = mock(DistrictRepository.class);
        MandalRepository mandals = mock(MandalRepository.class);
        SchoolRepository schools = mock(SchoolRepository.class);
        AcademicYearRepository academicYears = mock(AcademicYearRepository.class);
        CasteRepository castes = mock(CasteRepository.class);
        ClassRepository classes = mock(ClassRepository.class);
        RelationshipRepository relationships = mock(RelationshipRepository.class);

        when(states.findById(1)).thenReturn(Optional.of(StateMaster.builder()
                .stId(1).stName("Andhra Pradesh").isDeleted(false).build()));
        when(districts.findById(2)).thenReturn(Optional.of(DistrictMaster.builder()
                .distId(2).distName("Nellore").stId(1).isDeleted(false).build()));
        when(mandals.findById(3)).thenReturn(Optional.of(MandalMaster.builder()
                .mndlId(3).mndlName("Marripadu").distId(2).isDeleted(false).build()));
        when(schools.findById(4)).thenReturn(Optional.of(SchoolMaster.builder()
                .schId(4).schName("ZPHS Marripadu").mndlId(3).isDeleted(false)
                .headmasterName("Headmaster").headmasterPhone("9876543210")
                .margadarsiTeacherName("Teacher").margadarsiTeacherPhone("9876543211").build()));
        when(academicYears.findById(5)).thenReturn(Optional.of(AcademicYear.builder()
                .academicYearId(5).academicYearName("2026-2027").isActive(true).isDeleted(false).build()));
        when(castes.findByIsDeletedFalse()).thenReturn(java.util.List.of(CasteMaster.builder()
                .casteId(1).casteName("OC").isDeleted(false).build()));
        when(classes.findByIsDeletedFalseOrderByClassOrderAsc()).thenReturn(java.util.List.of(ClassMaster.builder()
                .classId(1).className("8").classOrder(8).isDeleted(false).build()));
        when(relationships.findByIsDeletedFalse()).thenReturn(java.util.List.of(RelationshipMaster.builder()
                .relationshipId(1).relationshipName("Father").isDeleted(false).build()));

        StudentImportService service = new StudentImportService(null, null, null, states, districts, mandals,
                schools, castes, relationships, classes, null, null, academicYears);
        byte[] bytes = service.generateTemplate(1, 2, 3, 4, 5);
        String previewPath = System.getProperty("saho.template.preview");
        if (previewPath != null && !previewPath.isBlank()) {
            Path output = Path.of(previewPath);
            Files.createDirectories(output.toAbsolutePath().getParent());
            Files.write(output, bytes);
        }

        try (Workbook workbook = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            XSSFSheet sheet = (XSSFSheet) workbook.getSheet("Students");
            assertNotNull(sheet);
            assertFalse(sheet.getCTWorksheet().isSetAutoFilter());
            assertTrue(sheet.getTables().isEmpty());
            assertEquals(25, sheet.getRow(4).getLastCellNum());
            assertEquals("Admission Number", sheet.getRow(4).getCell(0).getStringCellValue());
            assertEquals("Mother Status", sheet.getRow(4).getCell(24).getStringCellValue());
            assertTrue(sheet.getRow(1).getCell(0).getStringCellValue().contains("Mandal Name: Marripadu"));
            assertTrue(sheet.getRow(2).getCell(0).getStringCellValue().contains("Name of the School: ZPHS Marripadu"));
            assertTrue(sheet.getColumnWidth(14) > sheet.getColumnWidth(3));
            var titleFont = workbook.getFontAt(sheet.getRow(0).getCell(0).getCellStyle().getFontIndexAsInt());
            var infoFont = workbook.getFontAt(sheet.getRow(1).getCell(0).getCellStyle().getFontIndexAsInt());
            var headerFont = workbook.getFontAt(sheet.getRow(4).getCell(0).getCellStyle().getFontIndexAsInt());
            var entryFont = workbook.getFontAt(sheet.getRow(5).getCell(13).getCellStyle().getFontIndexAsInt());
            assertEquals("Arial", titleFont.getFontName());
            assertEquals(16, titleFont.getFontHeightInPoints());
            assertTrue(titleFont.getBold());
            assertEquals("Arial", infoFont.getFontName());
            assertEquals(11, infoFont.getFontHeightInPoints());
            assertTrue(infoFont.getBold());
            assertEquals("Arial", headerFont.getFontName());
            assertEquals(11, headerFont.getFontHeightInPoints());
            assertTrue(headerFont.getBold());
            assertEquals("Arial", entryFont.getFontName());
            assertEquals(11, entryFont.getFontHeightInPoints());
            assertFalse(entryFont.getBold());
            assertTrue(sheet.getRow(5).getHeightInPoints() >= 24);
            assertTrue(workbook.getPrintArea(0).contains("$Y$1005"));
            assertTrue(sheet.getCTWorksheet().getSheetViews().getSheetViewArray(0).getZoomScale() >= 80);
            assertEquals("_Import Metadata", workbook.getSheetName(1));
            assertEquals(19, sheet.getDataValidations().size());
            assertValidationRange(sheet, "E6:E1005");
            assertValidationRange(sheet, "G6:G1005");
            assertValidationRange(sheet, "H6:H1005");
            assertValidationRange(sheet, "I6:I1005");
            assertValidationRange(sheet, "J6:J1005");
            assertValidationRange(sheet, "M6:M1005");
            assertValidationRange(sheet, "N6:N1005");
            assertValidationRange(sheet, "P6:P1005");
            assertValidationRange(sheet, "Q6:Q1005");
            assertValidationRange(sheet, "R6:R1005");
            assertValidationRange(sheet, "U6:U1005");
            assertValidationRange(sheet, "V6:V1005");
            assertValidationRange(sheet, "X6:X1005");
            assertValidationRange(sheet, "Y6:Y1005");
            assertValidationRange(sheet, "F6:F1005");
            assertValidationRange(sheet, "A6:A1005");
            assertValidationRange(sheet, "C6:C1005");
            assertValidationRange(sheet, "D6:D1005");
            assertValidationRange(sheet, "L6:L1005");
            assertEquals("\"Male,Female\"", validationAt(sheet, "E6:E1005").getValidationConstraint().getFormula1());
            assertArrayEquals(new String[]{"Male", "Female"},
                    validationAt(sheet, "E6:E1005").getValidationConstraint().getExplicitListValues());
            assertTrue(validationAt(sheet, "E6:E1005").getSuppressDropDownArrow());
            assertEquals("ReligionOptions", validationAt(sheet, "G6:G1005").getValidationConstraint().getFormula1());
            assertTrue(validationAt(sheet, "G6:G1005").getSuppressDropDownArrow());
            assertArrayEquals(new String[]{"Hindu", "Muslim", "Christian", "Buddhist", "Jain", "Sikh", "Other"},
                    lookupValues(workbook, "ReligionOptions"));
            assertArrayEquals(new String[]{"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"},
                    validationAt(sheet, "H6:H1005").getValidationConstraint().getExplicitListValues());
            assertArrayEquals(new String[]{"None", "Single Parent", "Orphan"},
                    validationAt(sheet, "P6:P1005").getValidationConstraint().getExplicitListValues());
            assertArrayEquals(new String[]{"Active", "Completed", "Transferred", "Dropped"},
                    validationAt(sheet, "R6:R1005").getValidationConstraint().getExplicitListValues());
            assertEquals("Blood Group", validationAt(sheet, "H6:H1005").getPromptBoxTitle());
            assertTrue(validationAt(sheet, "N6:N1005").getValidationConstraint().getFormula1().contains("Daily Wage Worker"));
            assertTrue(validationAt(sheet, "U6:U1005").getValidationConstraint().getFormula1().contains("Private Employee"));
            assertTrue(validationAt(sheet, "V6:V1005").getValidationConstraint().getFormula1().contains("Abandoned"));
            assertTrue(validationAt(sheet, "Y6:Y1005").getValidationConstraint().getFormula1().contains("Unknown"));
            assertTrue(validationAt(sheet, "Q6:Q1005").getValidationConstraint().getFormula1().contains("Promoted"));
            assertTrue(validationAt(sheet, "Q6:Q1005").getValidationConstraint().getFormula1().contains("Readmission"));
            assertArrayEquals(new String[]{"Farmer", "Driver", "Mason", "Carpenter", "Electrician", "Teacher",
                            "Tailor", "Homemaker", "Business", "Daily Wage Worker", "Private Employee", "Other"},
                    validationAt(sheet, "N6:N1005").getValidationConstraint().getExplicitListValues());
            assertArrayEquals(new String[]{"Alive", "Deceased", "Abandoned", "Separated", "Divorced", "Missing", "Unknown"},
                    validationAt(sheet, "V6:V1005").getValidationConstraint().getExplicitListValues());
            assertArrayEquals(new String[]{"New", "Promoted", "Transfer", "Readmission", "Retained"},
                    validationAt(sheet, "Q6:Q1005").getValidationConstraint().getExplicitListValues());
            assertTrue(validationAt(sheet, "F6:F1005").getValidationConstraint().getFormula1().contains("LEN(F6)=12"));
            assertFalse(validationAt(sheet, "F6:F1005").getEmptyCellAllowed());
            assertTrue(validationAt(sheet, "L6:L1005").getValidationConstraint().getFormula1().contains("LEN(L6)=10"));
            assertFalse(validationAt(sheet, "L6:L1005").getEmptyCellAllowed());
            assertTrue(validationAt(sheet, "A6:A1005").getValidationConstraint().getFormula1().contains("COUNTIF"));
            assertTrue(validationAt(sheet, "C6:C1005").getValidationConstraint().getFormula1().contains("SUBSTITUTE"));
            assertTrue(validationAt(sheet, "D6:D1005").getValidationConstraint().getFormula1().contains("TODAY()"));
            assertFalse(validationAt(sheet, "D6:D1005").getEmptyCellAllowed());
            assertTrue(validationAt(sheet, "C6:C1005").getEmptyCellAllowed());
            assertTrue(workbook.getName("CasteOptions").getRefersToFormula().contains("'_Student Entry Lists'!"));
            assertEquals("OC", workbook.getSheet("_Student Entry Lists").getRow(0).getCell(1).getStringCellValue());
            assertEquals("8", workbook.getSheet("_Student Entry Lists").getRow(0).getCell(2).getStringCellValue());
            assertEquals("Father", workbook.getSheet("_Student Entry Lists").getRow(0).getCell(3).getStringCellValue());
            assertEquals("OC", lookupValues(workbook, "CasteOptions")[0]);
            assertEquals("8", lookupValues(workbook, "ClassOptions")[0]);
            assertEquals("Father", lookupValues(workbook, "RelationshipOptions")[0]);
        }
    }

    private String[] lookupValues(Workbook workbook, String rangeName) {
        String formula = workbook.getName(rangeName).getRefersToFormula();
        int firstDollar = formula.indexOf('$');
        int secondDollar = formula.indexOf('$', firstDollar + 1);
        String column = formula.substring(firstDollar + 1, secondDollar);
        int columnIndex = org.apache.poi.ss.util.CellReference.convertColStringToIndex(column);
        int lastRow = Integer.parseInt(formula.substring(formula.lastIndexOf('$') + 1)) - 1;
        return java.util.stream.IntStream.rangeClosed(0, lastRow)
                .mapToObj(index -> workbook.getSheet("_Student Entry Lists").getRow(index).getCell(columnIndex)
                        .getStringCellValue())
                .toArray(String[]::new);
    }

    private void assertValidationRange(XSSFSheet sheet, String expectedRange) {
        assertTrue(sheet.getDataValidations().stream()
                .map(DataValidation::getRegions)
                .flatMap(regions -> java.util.Arrays.stream(regions.getCellRangeAddresses()))
                .anyMatch(range -> expectedRange.equals(range.formatAsString())), expectedRange + " validation missing");
    }

    private DataValidation validationAt(XSSFSheet sheet, String expectedRange) {
        return sheet.getDataValidations().stream()
                .filter(validation -> java.util.Arrays.stream(validation.getRegions().getCellRangeAddresses())
                        .anyMatch(range -> expectedRange.equals(range.formatAsString())))
                .findFirst().orElseThrow(() -> new AssertionError(expectedRange + " validation missing"));
    }
}
