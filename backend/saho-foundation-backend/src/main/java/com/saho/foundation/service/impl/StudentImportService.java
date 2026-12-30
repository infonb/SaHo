package com.saho.foundation.service.impl;

import com.saho.foundation.dto.StudentAcademicRequestDto;
import com.saho.foundation.dto.StudentRequestDto;
import com.saho.foundation.dto.StudentResponseDto;
import com.saho.foundation.dto.imports.BulkImportResponse;
import com.saho.foundation.dto.imports.ImportErrorDto;
import com.saho.foundation.dto.imports.StudentImportRow;
import com.saho.foundation.entity.*;
import com.saho.foundation.enums.AdmissionType;
import com.saho.foundation.enums.Gender;
import com.saho.foundation.enums.ParentOccupation;
import com.saho.foundation.enums.ParentStatus;
import com.saho.foundation.enums.OrphanStatus;
import com.saho.foundation.enums.Religion;
import com.saho.foundation.enums.StudentAcademicStatus;
import com.saho.foundation.repository.*;
import com.saho.foundation.service.iservices.StudentService;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.ss.util.RegionUtil;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class StudentImportService {

    private static final Logger log = LoggerFactory.getLogger(StudentImportService.class);
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern AADHAAR_PATTERN = Pattern.compile("^\\d{12}$");
    private static final Pattern DATE_PATTERN = Pattern.compile("^\\d{2}-\\d{2}-\\d{4}$");
    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final Set<String> VALID_BLOOD_GROUPS = Set.of("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-");
    private static final List<String> TEMPLATE_HEADERS = List.of(
            "Admission Number", "Student Full Name", "Email", "DOB", "Gender",
            "Aadhaar", "Religion", "Blood Group", "Caste", "Class",
            "Guardian Full Name", "Guardian Phone", "Relationship", "Occupation", "Address",
            "Orphan Status", "Admission Type", "Status", "Remarks",
            "Father Name", "Father Occupation", "Father Status",
            "Mother Name", "Mother Occupation", "Mother Status"
    );
    private static final List<String> LEGACY_TEMPLATE_HEADERS = List.of(
            "First Name", "Last Name", "Email", "DOB", "Gender",
            "Aadhaar", "Religion", "Blood Group", "Caste",
            "State", "District", "Mandal", "School", "Class",
            "Guardian First Name", "Guardian Last Name",
            "Guardian Phone", "Relationship", "Occupation", "Address",
            "Orphan Status", "Admission Number", "Admission Type", "Status", "Remarks",
            "Father Name", "Father Occupation", "Father Status",
            "Mother Name", "Mother Occupation", "Mother Status"
    );
    private static final int TEMPLATE_HEADER_ROW = 4;
    private static final String IMPORT_METADATA_SHEET = "_Import Metadata";
    private static final Set<Integer> CENTERED_TEMPLATE_COLUMNS = Set.of(0, 3, 4, 5, 7, 9, 11, 15, 16, 17, 21, 24);

    private final StudentService studentService;
    private final StudentRepository studentRepository;
    private final GuardianRepository guardianRepository;
    private final StateRepository stateRepository;
    private final DistrictRepository districtRepository;
    private final MandalRepository mandalRepository;
    private final SchoolRepository schoolRepository;
    private final CasteRepository casteRepository;
    private final RelationshipRepository relationshipRepository;
    private final ClassRepository classRepository;
    private final SponsorRepository sponsorRepository;
    private final StudentSponsorRepository studentSponsorRepository;
    private final AcademicYearRepository academicYearRepository;

    public byte[] generateTemplate(Integer stateId, Integer districtId, Integer mandalId,
                                   Integer schoolId, Integer academicYearId) throws IOException {
        StateMaster state = stateRepository.findById(stateId)
                .filter(item -> !Boolean.TRUE.equals(item.getIsDeleted()))
                .orElseThrow(() -> new IllegalArgumentException("Selected state is not available"));
        DistrictMaster district = districtRepository.findById(districtId)
                .filter(item -> !Boolean.TRUE.equals(item.getIsDeleted()) && stateId.equals(item.getStId()))
                .orElseThrow(() -> new IllegalArgumentException("Selected district does not belong to the selected state"));
        MandalMaster mandal = mandalRepository.findById(mandalId)
                .filter(item -> !Boolean.TRUE.equals(item.getIsDeleted()) && districtId.equals(item.getDistId()))
                .orElseThrow(() -> new IllegalArgumentException("Selected mandal does not belong to the selected district"));
        SchoolMaster school = schoolRepository.findById(schoolId)
                .filter(item -> !Boolean.TRUE.equals(item.getIsDeleted()) && mandalId.equals(item.getMndlId()))
                .orElseThrow(() -> new IllegalArgumentException("Selected school does not belong to the selected mandal"));
        AcademicYear academicYear = academicYearRepository.findById(academicYearId)
                .filter(item -> !Boolean.TRUE.equals(item.getIsDeleted()) && Boolean.TRUE.equals(item.getIsActive()))
                .orElseThrow(() -> new IllegalArgumentException("Selected academic year is not active"));

        try (Workbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet("Students");

            Font headerFont = workbook.createFont();
            headerFont.setFontName("Arial");
            headerFont.setBold(true);
            headerFont.setFontHeightInPoints((short) 11);

            Font titleFont = workbook.createFont();
            titleFont.setFontName("Arial");
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 16);

            CellStyle headerStyle = workbook.createCellStyle();
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.LIGHT_GREEN.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setBorderBottom(BorderStyle.THIN);
            headerStyle.setBorderTop(BorderStyle.THIN);
            headerStyle.setBorderLeft(BorderStyle.THIN);
            headerStyle.setBorderRight(BorderStyle.THIN);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            headerStyle.setWrapText(true);

            CellStyle titleStyle = workbook.createCellStyle();
            titleStyle.setFont(titleFont);
            titleStyle.setAlignment(HorizontalAlignment.CENTER);
            titleStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            titleStyle.setWrapText(true);
            setThinBorders(titleStyle);

            CellStyle infoStyle = workbook.createCellStyle();
            Font infoFont = workbook.createFont();
            infoFont.setFontName("Arial");
            infoFont.setBold(true);
            infoFont.setFontHeightInPoints((short) 11);
            infoStyle.setFont(infoFont);
            infoStyle.setWrapText(true);
            infoStyle.setAlignment(HorizontalAlignment.CENTER);
            infoStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setThinBorders(infoStyle);

            CellStyle bodyStyle = workbook.createCellStyle();
            Font entryFont = workbook.createFont();
            entryFont.setFontName("Arial");
            entryFont.setFontHeightInPoints((short) 11);
            bodyStyle.setFont(entryFont);
            setThinBorders(bodyStyle);
            bodyStyle.setAlignment(HorizontalAlignment.LEFT);
            bodyStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            bodyStyle.setWrapText(true);
            bodyStyle.setDataFormat(workbook.createDataFormat().getFormat("@"));
            CellStyle centeredBodyStyle = workbook.createCellStyle();
            centeredBodyStyle.cloneStyleFrom(bodyStyle);
            centeredBodyStyle.setAlignment(HorizontalAlignment.CENTER);
            CellStyle dateBodyStyle = workbook.createCellStyle();
            dateBodyStyle.cloneStyleFrom(bodyStyle);
            dateBodyStyle.setAlignment(HorizontalAlignment.CENTER);
            dateBodyStyle.setDataFormat(workbook.createDataFormat().getFormat("dd-mm-yyyy"));
            CellStyle alternateBodyStyle = workbook.createCellStyle();
            alternateBodyStyle.cloneStyleFrom(bodyStyle);
            alternateBodyStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            alternateBodyStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            CellStyle alternateCenteredBodyStyle = workbook.createCellStyle();
            alternateCenteredBodyStyle.cloneStyleFrom(centeredBodyStyle);
            alternateCenteredBodyStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            alternateCenteredBodyStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            CellStyle alternateDateBodyStyle = workbook.createCellStyle();
            alternateDateBodyStyle.cloneStyleFrom(alternateBodyStyle);
            alternateDateBodyStyle.setAlignment(HorizontalAlignment.CENTER);
            alternateDateBodyStyle.setDataFormat(workbook.createDataFormat().getFormat("dd-mm-yyyy"));

            Row titleRow = sheet.createRow(0);
            titleRow.setHeightInPoints(31);
            Cell titleCell = titleRow.createCell(0);
            titleCell.setCellValue("SAHO FOUNDATION – ORPHAN / SEMI ORPHAN STUDENTS PARTICULARS ("
                    + academicYear.getAcademicYearName() + ")");
            titleCell.setCellStyle(titleStyle);
            mergeWithBorders(sheet, 0, 0, 0, TEMPLATE_HEADERS.size() - 1);

            Row academicRow = sheet.createRow(1);
            academicRow.setHeightInPoints(23);
            setInfoCell(academicRow, 0, "Mandal Name: " + mandal.getMndlName(), infoStyle);
            mergeWithBorders(sheet, 1, 1, 0, TEMPLATE_HEADERS.size() - 1);

            Row schoolRow = sheet.createRow(2);
            schoolRow.setHeightInPoints(23);
            setInfoCell(schoolRow, 0, "Name of the School: " + school.getSchName(), infoStyle);
            mergeWithBorders(sheet, 2, 2, 0, TEMPLATE_HEADERS.size() - 1);

            Row contactsRow = sheet.createRow(3);
            contactsRow.setHeightInPoints(25);
            setInfoCell(contactsRow, 0, "Headmaster: " + nullToEmpty(school.getHeadmasterName())
                    + " (Phone Number: " + nullToEmpty(school.getHeadmasterPhone()) + ")    "
                    + "Margadarsi Teacher: " + nullToEmpty(school.getMargadarsiTeacherName())
                    + " (Phone Number: " + nullToEmpty(school.getMargadarsiTeacherPhone()) + ")", infoStyle);
            mergeWithBorders(sheet, 3, 3, 0, TEMPLATE_HEADERS.size() - 1);

            Row headerRow = sheet.createRow(TEMPLATE_HEADER_ROW);
            headerRow.setHeightInPoints(48);
            for (int i = 0; i < TEMPLATE_HEADERS.size(); i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(TEMPLATE_HEADERS.get(i));
                cell.setCellStyle(headerStyle);
            }
            for (int rowIndex = TEMPLATE_HEADER_ROW + 1; rowIndex <= TEMPLATE_HEADER_ROW + 1000; rowIndex++) {
                Row dataRow = sheet.createRow(rowIndex);
                dataRow.setHeightInPoints(24);
                for (int column = 0; column < TEMPLATE_HEADERS.size(); column++) {
                    boolean alternate = rowIndex % 2 == 0;
                    boolean centered = CENTERED_TEMPLATE_COLUMNS.contains(column);
                    CellStyle rowStyle = column == 3
                            ? (alternate ? alternateDateBodyStyle : dateBodyStyle)
                            : centered
                                    ? (alternate ? alternateCenteredBodyStyle : centeredBodyStyle)
                                    : (alternate ? alternateBodyStyle : bodyStyle);
                    dataRow.createCell(column).setCellStyle(rowStyle);
                }
            }
            sheet.createFreezePane(0, TEMPLATE_HEADER_ROW + 1);
            sheet.setZoom(85);
            sheet.getPrintSetup().setLandscape(true);
            sheet.getPrintSetup().setFitWidth((short) 1);
            sheet.getPrintSetup().setFitHeight((short) 0);
            sheet.setFitToPage(true);
            sheet.setRepeatingRows(CellRangeAddress.valueOf("1:5"));
            sheet.setMargin(Sheet.LeftMargin, 0.25);
            sheet.setMargin(Sheet.RightMargin, 0.25);
            sheet.setMargin(Sheet.TopMargin, 0.4);
            sheet.setMargin(Sheet.BottomMargin, 0.4);
            workbook.setPrintArea(workbook.getSheetIndex(sheet), 0, TEMPLATE_HEADERS.size() - 1,
                    0, TEMPLATE_HEADER_ROW + 1000);
            int[] columnWidths = {
                    21, 31, 36, 16, 14, 19, 17, 16, 16, 12,
                    31, 19, 19, 23, 40, 20, 19, 15, 40, 27,
                    23, 18, 27, 23, 18
            };
            for (int i = 0; i < TEMPLATE_HEADERS.size(); i++) {
                sheet.setColumnWidth(i, columnWidths[i] * 256);
            }

            Sheet metadata = workbook.createSheet(IMPORT_METADATA_SHEET);
            CellStyle helperStyle = workbook.createCellStyle();
            Font helperFont = workbook.createFont();
            helperFont.setFontName("Arial");
            helperFont.setFontHeightInPoints((short) 10);
            helperStyle.setFont(helperFont);
            Row metadataHeader = metadata.createRow(0);
            Row metadataValues = metadata.createRow(1);
            String[] metadataKeys = {"state_id", "district_id", "mandal_id", "school_id", "academic_year_id"};
            Integer[] metadataIds = {stateId, districtId, mandalId, schoolId, academicYearId};
            for (int i = 0; i < metadataKeys.length; i++) {
                Cell keyCell = metadataHeader.createCell(i);
                keyCell.setCellValue(metadataKeys[i]);
                keyCell.setCellStyle(helperStyle);
                Cell valueCell = metadataValues.createCell(i);
                valueCell.setCellValue(metadataIds[i]);
                valueCell.setCellStyle(helperStyle);
            }
            workbook.setSheetVisibility(workbook.getSheetIndex(metadata), SheetVisibility.VERY_HIDDEN);

            Sheet lookups = workbook.createSheet("_Student Entry Lists");
            workbook.setSheetVisibility(workbook.getSheetIndex(lookups), SheetVisibility.VERY_HIDDEN);
            addStudentEntryValidations(workbook, sheet, lookups);

            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            workbook.write(bos);
            return bos.toByteArray();
        }
    }

    private static void setInfoCell(Row row, int column, String value, CellStyle style) {
        Cell cell = row.createCell(column);
        cell.setCellValue(value == null ? "" : value);
        cell.setCellStyle(style);
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private static void setThinBorders(CellStyle style) {
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
    }

    private static void mergeWithBorders(Sheet sheet, int firstRow, int lastRow, int firstColumn, int lastColumn) {
        CellRangeAddress region = new CellRangeAddress(firstRow, lastRow, firstColumn, lastColumn);
        sheet.addMergedRegion(region);
        RegionUtil.setBorderTop(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderBottom(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderLeft(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderRight(BorderStyle.THIN, region, sheet);
    }

    private void addStudentEntryValidations(Workbook workbook, Sheet sheet, Sheet lookups) {
        addListValidation(sheet, 4, "Gender", "Choose Male or Female.",
                new String[]{"Male", "Female"}, null, false);
        addListValidation(sheet, 6, "Religion", "Choose a listed religion.",
                null, createLookupName(workbook, lookups, "ReligionOptions",
                        Arrays.stream(Religion.values()).map(Religion::getLabel).toList()));
        addListValidation(sheet, 7, "Blood Group", "Choose a listed blood group.",
                new String[]{"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"}, null);
        addListValidation(sheet, 8, "Caste", "Choose a caste from the existing master data.",
                null, createLookupName(workbook, lookups, "CasteOptions", casteRepository.findByIsDeletedFalse()
                        .stream().map(CasteMaster::getCasteName).filter(Objects::nonNull).distinct()
                        .sorted(String.CASE_INSENSITIVE_ORDER).toList()));
        addListValidation(sheet, 9, "Class", "Choose a class from the existing master data.",
                null, createLookupName(workbook, lookups, "ClassOptions", classRepository.findByIsDeletedFalseOrderByClassOrderAsc()
                        .stream().map(ClassMaster::getClassName).filter(Objects::nonNull).distinct().toList()), false);
        addListValidation(sheet, 12, "Relationship", "Choose a relationship from the existing master data.",
                null, createLookupName(workbook, lookups, "RelationshipOptions", relationshipRepository.findByIsDeletedFalse()
                        .stream().map(RelationshipMaster::getRelationshipName).filter(Objects::nonNull).distinct()
                        .sorted(String.CASE_INSENSITIVE_ORDER).toList()), false);

        String[] occupations = Arrays.stream(ParentOccupation.values())
                .map(ParentOccupation::getLabel).toArray(String[]::new);
        String[] parentStatuses = Arrays.stream(ParentStatus.values())
                .map(ParentStatus::getLabel).toArray(String[]::new);
        addListValidation(sheet, 13, "Guardian Occupation", "Choose a parent occupation.", occupations, null);
        addListValidation(sheet, 15, "Orphan Status", "Choose an orphan status.",
                Arrays.stream(OrphanStatus.values()).map(OrphanStatus::getLabel).toArray(String[]::new), null);
        addListValidation(sheet, 16, "Admission Type", "Choose an admission type.",
                Arrays.stream(AdmissionType.values()).map(AdmissionType::getLabel).toArray(String[]::new), null);
        addListValidation(sheet, 17, "Status", "Choose an existing student status.",
                Arrays.stream(StudentAcademicStatus.values()).map(StudentAcademicStatus::getLabel).toArray(String[]::new), null);
        addListValidation(sheet, 20, "Father Occupation", "Choose a parent occupation.", occupations, null);
        addListValidation(sheet, 21, "Father Status", "Choose a parent status.", parentStatuses, null);
        addListValidation(sheet, 23, "Mother Occupation", "Choose a parent occupation.", occupations, null);
        addListValidation(sheet, 24, "Mother Status", "Choose a parent status.", parentStatuses, null);

        addCustomValidation(sheet, 5,
                "=AND(LEN(F6)=12,SUMPRODUCT(--ISNUMBER(FIND(MID(F6,ROW($1:$12),1),\"0123456789\")))=12)",
                "Aadhaar must contain exactly 12 digits.", "Enter exactly 12 digits.", false);
        addCustomValidation(sheet, 0, "=OR(A6=\"\",COUNTIF($A$6:$A$1005,A6)=1)",
                "Duplicate Admission Number", "Admission Number must be unique in this worksheet.");
        addCustomValidation(sheet, 2,
                "=OR(C6=\"\",AND(LEN(C6)-LEN(SUBSTITUTE(C6,\"@\",\"\"))=1,FIND(\"@\",C6)>1,IFERROR(AND(FIND(\".\",C6,FIND(\"@\",C6)+2)>FIND(\"@\",C6)+1,FIND(\".\",C6,FIND(\"@\",C6)+2)<LEN(C6)),FALSE),ISERROR(FIND(\" \",C6))))",
                "Invalid Email", "Enter a valid email address, or leave the email blank.");
        addCustomValidation(sheet, 3,
                "=AND(ISNUMBER(D6),D6<=TODAY(),D6>=DATE(1900,1,1))",
                "Invalid Date of Birth", "Enter a valid Excel date in DD-MM-YYYY format. Future dates are not allowed.", false);
        addCustomValidation(sheet, 11,
                "=OR(L6=\"\",AND(LEN(L6)=10,SUMPRODUCT(--ISNUMBER(FIND(MID(L6,ROW($1:$10),1),\"0123456789\")))=10))",
                "Invalid Guardian Phone", "If provided, guardian phone must contain exactly 10 digits.", false);
    }

    private String createLookupName(Workbook workbook, Sheet lookups, String rangeName, List<String> values) {
        List<String> entries = values.stream().filter(value -> value != null && !value.isBlank()).distinct().toList();
        int rowCount = Math.max(entries.size(), 1);
        Font lookupFont = workbook.createFont();
        lookupFont.setFontName("Arial");
        lookupFont.setFontHeightInPoints((short) 10);
        CellStyle lookupStyle = workbook.createCellStyle();
        lookupStyle.setFont(lookupFont);
        Row firstRow = lookups.getRow(0);
        int column = firstRow == null || firstRow.getLastCellNum() < 0 ? 0 : firstRow.getLastCellNum();
        for (int rowIndex = 0; rowIndex < rowCount; rowIndex++) {
            Row row = lookups.getRow(rowIndex);
            if (row == null) row = lookups.createRow(rowIndex);
            Cell valueCell = row.createCell(column);
            valueCell.setCellValue(rowIndex < entries.size() ? entries.get(rowIndex) : "");
            valueCell.setCellStyle(lookupStyle);
        }
        Name name = workbook.createName();
        name.setNameName(rangeName);
        String lookupColumn = CellReference.convertNumToColString(column);
        name.setRefersToFormula("'_Student Entry Lists'!$" + lookupColumn + "$1:$" + lookupColumn + "$" + rowCount);
        return rangeName;
    }

    private void addListValidation(Sheet sheet, int column, String label, String prompt,
                                   String[] inlineValues, String namedRange) {
        addListValidation(sheet, column, label, prompt, inlineValues, namedRange, true);
    }

    private void addListValidation(Sheet sheet, int column, String label, String prompt,
                                   String[] inlineValues, String namedRange, boolean allowBlank) {
        DataValidationHelper helper = sheet.getDataValidationHelper();
        DataValidationConstraint constraint = inlineValues != null
                ? helper.createExplicitListConstraint(inlineValues)
                : helper.createFormulaListConstraint(namedRange);
        DataValidation validation = helper.createValidation(constraint,
                new CellRangeAddressList(5, 1004, column, column));
        configureValidation(validation, label, prompt,
                "Invalid " + label, "Select a value from the dropdown list.", allowBlank);
        // POI's method parameter is inverted relative to the OOXML showDropDown flag.
        // true here writes showDropDown=false, so Excel displays the selectable list arrow.
        validation.setSuppressDropDownArrow(true);
        sheet.addValidationData(validation);
    }

    private void addCustomValidation(Sheet sheet, int column, String formula, String errorTitle, String prompt) {
        addCustomValidation(sheet, column, formula, errorTitle, prompt, true);
    }

    private void addCustomValidation(Sheet sheet, int column, String formula, String errorTitle, String prompt,
                                     boolean allowBlank) {
        DataValidationHelper helper = sheet.getDataValidationHelper();
        DataValidationConstraint constraint = helper.createCustomConstraint(formula);
        DataValidation validation = helper.createValidation(constraint,
                new CellRangeAddressList(5, 1004, column, column));
        configureValidation(validation, errorTitle, prompt, errorTitle, prompt, allowBlank);
        sheet.addValidationData(validation);
    }

    private void configureValidation(DataValidation validation, String promptTitle, String prompt,
                                     String errorTitle, String errorMessage, boolean allowBlank) {
        validation.setEmptyCellAllowed(allowBlank);
        validation.setErrorStyle(DataValidation.ErrorStyle.STOP);
        validation.setShowErrorBox(true);
        validation.createErrorBox(errorTitle, errorMessage);
        validation.setShowPromptBox(true);
        validation.createPromptBox(promptTitle, prompt);
    }

    public BulkImportResponse importStudents(MultipartFile file) {
        List<StudentImportRow> rows = parseExcel(file);
        List<ImportErrorDto> allErrors = new ArrayList<>();
        Set<Integer> invalidRowNumbers = new HashSet<>();

        Set<String> aadhaarInFile = new HashSet<>();
        for (StudentImportRow row : rows) {
            List<String> rowErrors = new ArrayList<>();

            validateRequiredFields(row, rowErrors);
            validateFormats(row, rowErrors);

            if (!row.getAadhaar().isEmpty() && AADHAAR_PATTERN.matcher(row.getAadhaar()).matches()) {
                if (studentRepository.existsByAadhaarNumberAndIsDeletedFalse(row.getAadhaar())) {
                    rowErrors.add("Student with Aadhaar already exists");
                } else if (!aadhaarInFile.add(row.getAadhaar())) {
                    rowErrors.add("Duplicate Aadhaar found in uploaded file");
                }
            }

            String normalizedEmail = row.getEmail().toLowerCase();
            if (!row.getEmail().isEmpty() && EMAIL_PATTERN.matcher(row.getEmail()).matches()) {
                if (studentRepository.existsByEmailIdIgnoreCaseAndIsDeletedFalse(normalizedEmail)) {
                    rowErrors.add("Student with email already exists");
                }
            }

            if (!rowErrors.isEmpty()) {
                for (String msg : rowErrors) {
                    allErrors.add(ImportErrorDto.builder().row(row.getRowNumber()).message(msg).build());
                    invalidRowNumbers.add(row.getRowNumber());
                }
            }
        }

        List<ImportErrorDto> hierarchyErrors = validateHierarchy(rows);
        for (ImportErrorDto error : hierarchyErrors) {
            allErrors.add(error);
            invalidRowNumbers.add(error.getRow());
        }

        List<StudentImportRow> validRows = rows.stream()
                .filter(r -> !invalidRowNumbers.contains(r.getRowNumber()))
                .toList();

        BulkImportResponse saveResult = saveStudents(validRows);

        List<ImportErrorDto> combinedErrors = new ArrayList<>(allErrors);
        if (saveResult.getErrors() != null) {
            combinedErrors.addAll(saveResult.getErrors());
        }
        int totalInvalid = invalidRowNumbers.size()
                + (saveResult.getErrors() != null ? saveResult.getErrors().size() : 0);

        return BulkImportResponse.builder()
                .success(saveResult.getStudentsImported() > 0)
                .totalRows(rows.size())
                .validRows(rows.size() - totalInvalid)
                .invalidRows(totalInvalid)
                .studentsImported(saveResult.getStudentsImported())
                .guardiansCreated(saveResult.getGuardiansCreated() != null ? saveResult.getGuardiansCreated() : 0)
                .errors(combinedErrors.isEmpty() ? null : combinedErrors)
                .build();
    }

    private void validateRequiredFields(StudentImportRow row, List<String> errors) {
        if (row.getFullName().isEmpty()) errors.add("Student Full Name is required");
        if (row.getDob().isEmpty()) errors.add("DOB is required");
        if (row.getGender().isEmpty()) errors.add("Gender is required");
        if (row.getAadhaar().isEmpty()) errors.add("Aadhaar is required");
        if (row.getStateId() == null && row.getState().isEmpty()) errors.add("State is required");
        if (row.getDistrictId() == null && row.getDistrict().isEmpty()) errors.add("District is required");
        if (row.getMandalId() == null && row.getMandal().isEmpty()) errors.add("Mandal is required");
        if (row.getSchoolId() == null && row.getSchool().isEmpty()) errors.add("School is required");
        if (row.getStateId() != null && row.getAcademicYearId() == null) errors.add("Academic Year selection is missing from template");
        if (row.getClassName().isEmpty()) errors.add("Class is required");
        if (row.getGuardianFullName().isEmpty()) errors.add("Guardian Full Name is required");
        if (row.getRelationship().isEmpty()) errors.add("Relationship is required");
    }

    private void validateFormats(StudentImportRow row, List<String> errors) {
        if (!row.getEmail().isEmpty() && !EMAIL_PATTERN.matcher(row.getEmail()).matches()) {
            errors.add("Invalid email address");
        }

        if (!row.getDob().isEmpty()) {
            if (!DATE_PATTERN.matcher(row.getDob()).matches()) {
                errors.add("Invalid date format");
                errors.add("Expected dd-MM-yyyy");
            } else {
                try {
                    LocalDate.parse(row.getDob(), DATE_FORMATTER);
                } catch (DateTimeParseException e) {
                    errors.add("Invalid date format");
                    errors.add("Expected dd-MM-yyyy");
                }
            }
        }

        if (!row.getGender().isEmpty() && resolveGenderValue(row.getGender()) == null) {
            errors.add("Invalid gender");
        }

        if (!row.getAadhaar().isEmpty() && !AADHAAR_PATTERN.matcher(row.getAadhaar()).matches()) {
            errors.add("Invalid Aadhaar number");
        }

        if (!row.getBloodGroup().isEmpty() && !VALID_BLOOD_GROUPS.contains(row.getBloodGroup())) {
            errors.add("Invalid blood group");
        }

        if (!row.getCaste().isEmpty() && casteRepository.findByCasteNameIgnoreCase(row.getCaste()).isEmpty()) {
            errors.add("Invalid Caste");
        }

        if (!row.getClassName().isEmpty() && classRepository.findByClassNameIgnoreCase(row.getClassName()).isEmpty()) {
            errors.add("Invalid Class");
        }

        if (!row.getRelationship().isEmpty() && relationshipRepository
                .findByRelationshipNameIgnoreCase(row.getRelationship())
                .filter(relationship -> !Boolean.TRUE.equals(relationship.getIsDeleted())).isEmpty()) {
            errors.add("Invalid Relationship");
        }
    }

    private List<ImportErrorDto> validateHierarchy(List<StudentImportRow> rows) {
        List<ImportErrorDto> errors = new ArrayList<>();

        for (StudentImportRow row : rows) {
            if (row.getStateId() != null && row.getDistrictId() != null && row.getMandalId() != null && row.getSchoolId() != null) {
                StateMaster state = stateRepository.findById(row.getStateId()).orElse(null);
                DistrictMaster district = districtRepository.findById(row.getDistrictId()).orElse(null);
                MandalMaster mandal = mandalRepository.findById(row.getMandalId()).orElse(null);
                SchoolMaster school = schoolRepository.findById(row.getSchoolId()).orElse(null);
                AcademicYear academicYear = row.getAcademicYearId() == null ? null
                        : academicYearRepository.findById(row.getAcademicYearId()).orElse(null);
                if (state == null || Boolean.TRUE.equals(state.getIsDeleted())) {
                    errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("Invalid State in template metadata").build());
                } else if (district == null || Boolean.TRUE.equals(district.getIsDeleted()) || !row.getStateId().equals(district.getStId())) {
                    errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("District does not belong to selected state").build());
                } else if (mandal == null || Boolean.TRUE.equals(mandal.getIsDeleted()) || !row.getDistrictId().equals(mandal.getDistId())) {
                    errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("Mandal does not belong to selected district").build());
                } else if (school == null || Boolean.TRUE.equals(school.getIsDeleted()) || !row.getMandalId().equals(school.getMndlId())) {
                    errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("School does not belong to selected mandal").build());
                } else if (academicYear == null || Boolean.TRUE.equals(academicYear.getIsDeleted()) || !Boolean.TRUE.equals(academicYear.getIsActive())) {
                    errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("Invalid Academic Year in template metadata").build());
                }
                continue;
            }

            StateMaster state = stateRepository.findByStNameIgnoreCase(row.getState()).orElse(null);
            if (state == null) {
                errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("Invalid State").build());
                continue;
            }

            DistrictMaster district = districtRepository.findByDistNameIgnoreCaseAndStId(row.getDistrict(), state.getStId()).orElse(null);
            if (district == null) {
                errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("District does not belong to selected state").build());
                continue;
            }

            MandalMaster mandal = mandalRepository.findByMndlNameIgnoreCaseAndDistId(row.getMandal(), district.getDistId()).orElse(null);
            if (mandal == null) {
                errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("Invalid Mandal").build());
                continue;
            }

            SchoolMaster school = schoolRepository.findBySchNameIgnoreCaseAndMndlIdAndIsDeletedFalse(row.getSchool(), mandal.getMndlId()).orElse(null);
            if (school == null) {
                errors.add(ImportErrorDto.builder().row(row.getRowNumber()).message("School does not belong to selected Mandal").build());
            }
        }

        return errors;
    }

    private List<StudentImportRow> parseExcel(MultipartFile file) {
        List<StudentImportRow> rows = new ArrayList<>();
        try (Workbook workbook = new XSSFWorkbook(file.getInputStream())) {
            Sheet sheet = workbook.getSheet("Students");
            if (sheet == null) {
                throw new IllegalArgumentException("Sheet named 'Students' not found in the uploaded file");
            }

            Sheet metadata = workbook.getSheet(IMPORT_METADATA_SHEET);
            int newHeaderRow = findHeaderRow(sheet, TEMPLATE_HEADERS);
            boolean customizedTemplate = newHeaderRow >= 0 && metadata != null;
            if (newHeaderRow >= 0 && metadata == null) {
                throw new IllegalArgumentException("Customized template metadata is missing");
            }
            int headerRowIndex = customizedTemplate ? newHeaderRow : findHeaderRow(sheet, LEGACY_TEMPLATE_HEADERS);
            if (headerRowIndex < 0) {
                throw new IllegalArgumentException("Student column headings were not found in the uploaded file");
            }
            Integer selectedStateId = customizedTemplate ? readMetadataId(metadata, 0) : null;
            Integer selectedDistrictId = customizedTemplate ? readMetadataId(metadata, 1) : null;
            Integer selectedMandalId = customizedTemplate ? readMetadataId(metadata, 2) : null;
            Integer selectedSchoolId = customizedTemplate ? readMetadataId(metadata, 3) : null;
            Integer selectedAcademicYearId = customizedTemplate ? readMetadataId(metadata, 4) : null;
            int firstDataRow = headerRowIndex + 1;

            for (int i = firstDataRow; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) continue;

                int rowNum = i + 1;
                String admissionNo = getCellStringValue(row.getCell(customizedTemplate ? 0 : 21));
                String fullName = customizedTemplate
                        ? getCellStringValue(row.getCell(1))
                        : (getCellStringValue(row.getCell(0)) + " " + getCellStringValue(row.getCell(1))).trim();
                String email = getCellStringValue(row.getCell(2));
                String dob = getCellStringValue(row.getCell(3));
                String gender = getCellStringValue(row.getCell(4));
                String aadhaar = getCellStringValue(row.getCell(5));
                String religion = getCellStringValue(row.getCell(6));
                String bloodGroup = getCellStringValue(row.getCell(7));
                String caste = getCellStringValue(row.getCell(8));
                String className = getCellStringValue(row.getCell(customizedTemplate ? 9 : 13));
                String guardianFullName = customizedTemplate
                        ? getCellStringValue(row.getCell(10))
                        : (getCellStringValue(row.getCell(14)) + " " + getCellStringValue(row.getCell(15))).trim();
                String guardianPhone = getCellStringValue(row.getCell(customizedTemplate ? 11 : 16));
                String relationship = getCellStringValue(row.getCell(customizedTemplate ? 12 : 17));
                String occupation = getCellStringValue(row.getCell(customizedTemplate ? 13 : 18));
                String address = getCellStringValue(row.getCell(customizedTemplate ? 14 : 19));
                String orphanStatus = getCellStringValue(row.getCell(customizedTemplate ? 15 : 20));
                String admissionType = getCellStringValue(row.getCell(customizedTemplate ? 16 : 22));
                String status = getCellStringValue(row.getCell(customizedTemplate ? 17 : 23));
                String remarks = getCellStringValue(row.getCell(customizedTemplate ? 18 : 24));
                String fatherName = getCellStringValue(row.getCell(customizedTemplate ? 19 : 25));
                String fatherOccupation = getCellStringValue(row.getCell(customizedTemplate ? 20 : 26));
                String fatherStatus = getCellStringValue(row.getCell(customizedTemplate ? 21 : 27));
                String motherName = getCellStringValue(row.getCell(customizedTemplate ? 22 : 28));
                String motherOccupation = getCellStringValue(row.getCell(customizedTemplate ? 23 : 29));
                String motherStatus = getCellStringValue(row.getCell(customizedTemplate ? 24 : 30));
                String state = customizedTemplate ? "" : getCellStringValue(row.getCell(9));
                String district = customizedTemplate ? "" : getCellStringValue(row.getCell(10));
                String mandal = customizedTemplate ? "" : getCellStringValue(row.getCell(11));
                String school = customizedTemplate ? "" : getCellStringValue(row.getCell(12));

                if (log.isDebugEnabled()) {
                    Cell dobCell = row.getCell(3);
                    log.debug("Row {} | DOB Column: cellType={} | rawValue={} | parsedValue={}",
                            rowNum,
                            dobCell == null ? "null" : dobCell.getCellType().name(),
                            dobCell == null ? "null" : getCellRawValue(dobCell),
                            dob);
                }

                StudentImportRow importRow = StudentImportRow.builder()
                        .rowNumber(rowNum)
                        .fullName(fullName)
                        .email(email)
                        .dob(dob)
                        .gender(gender)
                        .aadhaar(aadhaar)
                        .religion(religion)
                        .bloodGroup(bloodGroup)
                        .caste(caste)
                        .state(state)
                        .district(district)
                        .mandal(mandal)
                        .school(school)
                        .stateId(selectedStateId)
                        .districtId(selectedDistrictId)
                        .mandalId(selectedMandalId)
                        .schoolId(selectedSchoolId)
                        .academicYearId(selectedAcademicYearId)
                        .className(className)
                        .guardianFullName(guardianFullName)
                        .guardianPhone(guardianPhone)
                        .relationship(relationship)
                        .occupation(occupation)
                        .address(address)
                        .orphanStatus(orphanStatus)
                        .admissionNo(admissionNo)
                        .admissionType(admissionType)
                        .status(status)
                        .remarks(remarks)
                        .fatherName(fatherName)
                        .fatherOccupation(fatherOccupation)
                        .fatherStatus(fatherStatus)
                        .motherName(motherName)
                        .motherOccupation(motherOccupation)
                        .motherStatus(motherStatus)
                        .build();

                if (isBlankDataRow(row, customizedTemplate ? TEMPLATE_HEADERS.size() : LEGACY_TEMPLATE_HEADERS.size())) continue;

                rows.add(importRow);
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Failed to read Excel file: " + e.getMessage());
        }
        return rows;
    }

    private int findHeaderRow(Sheet sheet, List<String> expectedHeaders) {
        for (int rowIndex = sheet.getFirstRowNum(); rowIndex <= sheet.getLastRowNum(); rowIndex++) {
            Row candidate = sheet.getRow(rowIndex);
            if (candidate == null) continue;
            boolean matches = true;
            for (int column = 0; column < expectedHeaders.size(); column++) {
                String actual = getCellStringValue(candidate.getCell(column));
                if (!expectedHeaders.get(column).equalsIgnoreCase(actual)) {
                    matches = false;
                    break;
                }
            }
            if (matches) return rowIndex;
        }
        return -1;
    }

    private boolean isBlankDataRow(Row row, int columnCount) {
        for (int column = 0; column < columnCount; column++) {
            if (!getCellStringValue(row.getCell(column)).isBlank()) return false;
        }
        return true;
    }

    private Integer readMetadataId(Sheet metadata, int column) {
        String value = getCellStringValue(metadata.getRow(1) == null ? null : metadata.getRow(1).getCell(column));
        try {
            return Integer.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String getCellStringValue(Cell cell) {
        if (cell == null) return "";
        try {
            return switch (cell.getCellType()) {
                case STRING -> cell.getStringCellValue().trim();
                case NUMERIC -> {
                    if (DateUtil.isCellDateFormatted(cell)) {
                        java.util.Date dateValue = cell.getDateCellValue();
                        String formatted = DATE_FORMATTER.format(
                                dateValue.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate()
                        );
                        log.debug("Date cell detected: rawSerial={} formatted={}",
                                cell.getNumericCellValue(), formatted);
                        yield formatted;
                    }
                    double val = cell.getNumericCellValue();
                    if (val == Math.floor(val) && !Double.isInfinite(val)) {
                        yield String.valueOf((long) val);
                    }
                    yield String.valueOf(val);
                }
                case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
                default -> "";
            };
        } catch (Exception e) {
            log.warn("Failed to read cell value: {}", e.getMessage());
            return "";
        }
    }

    private String getCellRawValue(Cell cell) {
        if (cell == null) return "null";
        try {
            return switch (cell.getCellType()) {
                case STRING -> "\"" + cell.getStringCellValue() + "\"";
                case NUMERIC -> String.valueOf(cell.getNumericCellValue());
                case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
                case FORMULA -> cell.getCellFormula();
                default -> cell.getCellType().name();
            };
        } catch (Exception e) {
            return "error: " + e.getMessage();
        }
    }

    public BulkImportResponse saveStudents(List<StudentImportRow> rows) {
        int studentsImported = 0;
        int guardiansCreated = 0;
        List<ImportErrorDto> saveErrors = new ArrayList<>();
        Map<String, Integer> guardianIdCache = new HashMap<>();
        Set<String> createdGuardianPhones = new HashSet<>();

        for (StudentImportRow row : rows) {
            try {
                StateMaster state = row.getStateId() != null
                        ? stateRepository.findById(row.getStateId()).orElseThrow(() -> new IllegalStateException("State not found"))
                        : stateRepository.findByStNameIgnoreCase(row.getState())
                                .orElseThrow(() -> new IllegalStateException("State not found: " + row.getState()));

                DistrictMaster district = row.getDistrictId() != null
                        ? districtRepository.findById(row.getDistrictId()).orElseThrow(() -> new IllegalStateException("District not found"))
                        : districtRepository.findByDistNameIgnoreCaseAndStId(row.getDistrict(), state.getStId())
                                .orElseThrow(() -> new IllegalStateException("District not found: " + row.getDistrict()));

                MandalMaster mandal = row.getMandalId() != null
                        ? mandalRepository.findById(row.getMandalId()).orElseThrow(() -> new IllegalStateException("Mandal not found"))
                        : mandalRepository.findByMndlNameIgnoreCaseAndDistId(row.getMandal(), district.getDistId())
                                .orElseThrow(() -> new IllegalStateException("Mandal not found: " + row.getMandal()));

                SchoolMaster school = row.getSchoolId() != null
                        ? schoolRepository.findById(row.getSchoolId()).orElseThrow(() -> new IllegalStateException("School not found"))
                        : schoolRepository.findBySchNameIgnoreCaseAndMndlIdAndIsDeletedFalse(row.getSchool(), mandal.getMndlId())
                                .orElseThrow(() -> new IllegalStateException("School not found: " + row.getSchool()));

                Integer castleId = null;
                if (!row.getCaste().isEmpty()) {
                    castleId = casteRepository.findByCasteNameIgnoreCase(row.getCaste())
                            .map(CasteMaster::getCasteId)
                            .orElse(null);
                }

                Integer classId = classRepository.findByClassNameIgnoreCase(row.getClassName())
                        .map(ClassMaster::getClassId)
                        .orElseThrow(() -> new IllegalStateException("Class not found: " + row.getClassName()));

                Integer relationshipId = relationshipRepository.findByRelationshipNameIgnoreCase(row.getRelationship())
                        .map(RelationshipMaster::getRelationshipId)
                        .orElseThrow(() -> new IllegalStateException("Relationship not found: " + row.getRelationship()));

                String email = row.getEmail().toLowerCase();
                if (email.isEmpty()) {
                    email = row.getAadhaar() + "@saho-foundation.org";
                }

                // Build StudentRequestDto
                StudentRequestDto dto = new StudentRequestDto();
                dto.setFullName(row.getFullName());
                dto.setEmailId(email);
                dto.setDob(LocalDate.parse(row.getDob(), DATE_FORMATTER));
                dto.setGender(resolveGenderValue(row.getGender()));
                dto.setAadhaarNumber(row.getAadhaar());
                dto.setCasteId(castleId);
                dto.setReligion(resolveReligionValue(row.getReligion()));
                dto.setBloodGroup(row.getBloodGroup().isEmpty() ? null : row.getBloodGroup());
                dto.setOrphanStatus(resolveOrphanStatusValue(row.getOrphanStatus()));
                dto.setSchId(school.getSchId());
                dto.setClassId(classId);
                dto.setImageUrl(null);
                dto.setCreatedBy(1);
                dto.setHasSibling(false);
                dto.setSiblingIds(null);

                // Parent mapping from explicit father/mother columns
                dto.setFatherName(row.getFatherName().isEmpty() ? null : row.getFatherName());
                dto.setFatherOccupation(row.getFatherOccupation().isEmpty() ? null : resolveParentOccupationValue(row.getFatherOccupation()));
                dto.setFatherStatus(row.getFatherStatus().isEmpty() ? null : resolveParentStatusValue(row.getFatherStatus()));
                dto.setMotherName(row.getMotherName().isEmpty() ? null : row.getMotherName());
                dto.setMotherOccupation(row.getMotherOccupation().isEmpty() ? null : resolveParentOccupationValue(row.getMotherOccupation()));
                dto.setMotherStatus(row.getMotherStatus().isEmpty() ? null : resolveParentStatusValue(row.getMotherStatus()));

                // Guardian: check if already resolved for this phone (reuse existing)
                String guardianPhone = row.getGuardianPhone() == null || row.getGuardianPhone().isBlank()
                        ? null
                        : row.getGuardianPhone().trim();
                Integer existingGuardianId = guardianIdCache.get(guardianPhone);
                if (existingGuardianId == null) {
                    Guardian existingGuardian = guardianRepository.findByPhoneNumber(guardianPhone).orElse(null);
                    if (existingGuardian != null) {
                        existingGuardianId = existingGuardian.getGuardianId();
                    }
                    guardianIdCache.put(guardianPhone, existingGuardianId);
                }

                if (existingGuardianId != null) {
                    dto.setGuardianId(existingGuardianId);
                } else {
                    if (createdGuardianPhones.add(guardianPhone)) {
                        guardiansCreated++;
                    }
                    StudentRequestDto.GuardianRequestDto guardianDto = new StudentRequestDto.GuardianRequestDto();
                    guardianDto.setFullName(row.getGuardianFullName());
                    guardianDto.setPhoneNumber(guardianPhone);
                    guardianDto.setRelationshipId(relationshipId);
                    guardianDto.setOcc(row.getOccupation().isEmpty() ? null : row.getOccupation());
                    guardianDto.setAddr(row.getAddress().isEmpty() ? null : row.getAddress());
                    dto.setGuardian(guardianDto);
                }

                // Academic details - resolve labels to enum codes
                String admissionType = resolveAdmissionTypeValue(row.getAdmissionType());
                String academicStatus = resolveAcademicStatusValue(row.getStatus());

                StudentAcademicRequestDto academicDetails = StudentAcademicRequestDto.builder()
                        .studentAcademicId(null)
                        .academicYearId(row.getAcademicYearId())
                        .schoolId(school.getSchId())
                        .classId(classId)
                        .admissionNo(row.getAdmissionNo().isEmpty() ? null : row.getAdmissionNo())
                        .admissionType(admissionType)
                        .status(academicStatus)
                        .remarks(row.getRemarks().isEmpty() ? null : row.getRemarks())
                        .isActive(true)
                        .createdBy(1)
                        .build();
                dto.setAcademicDetails(academicDetails);

                // Handle soft-deleted student reactivation
                Optional<Student> existingSoftDeleted = studentRepository
                        .findByAadhaarNumber(row.getAadhaar())
                        .filter(s -> Boolean.TRUE.equals(s.getIsDeleted()));
                if (existingSoftDeleted.isPresent()) {
                    Student student = existingSoftDeleted.get();
                    student.setIsDeleted(false);
                    student.setFullName(row.getFullName());
                    student.setEmailId(email);
                    student.setDob(LocalDate.parse(row.getDob(), DATE_FORMATTER));
                    student.setGender(resolveGenderValue(row.getGender()));
                    student.setAadhaarNumber(row.getAadhaar());
                    student.setCasteId(castleId);
                    student.setReligion(resolveReligionValue(row.getReligion()));
                    student.setBloodGroup(row.getBloodGroup().isEmpty() ? null : row.getBloodGroup());
                    student.setOrphanStatus(resolveOrphanStatusValue(row.getOrphanStatus()));
                    student = studentRepository.save(student);
                    assignDefaultSponsorByStudentId(student.getStudentId());
                    studentsImported++;
                    continue;
                }

                // Delegate to the Add Student service
                StudentResponseDto response = studentService.createStudent(dto);
                assignDefaultSponsorByStudentId(response.getStudentId());
                studentsImported++;

            } catch (Exception e) {
                log.error("Failed to import row {}: {}", row.getRowNumber(), e.getMessage(), e);
                saveErrors.add(ImportErrorDto.builder()
                        .row(row.getRowNumber())
                        .message("Failed to import: " + e.getMessage())
                        .build());
            }
        }

        return BulkImportResponse.builder()
                .success(studentsImported > 0)
                .studentsImported(studentsImported)
                .guardiansCreated(guardiansCreated)
                .errors(saveErrors.isEmpty() ? null : saveErrors)
                .build();
    }

    private void assignDefaultSponsorByStudentId(Integer studentId) {
        Sponsor defaultSponsor = sponsorRepository.findBySponsorNameIgnoreCase("SaHo Foundation")
                .orElse(null);
        if (defaultSponsor == null) {
            log.warn("Default sponsor 'SaHo Foundation' not found. Skipping sponsor assignment.");
            return;
        }
        Optional<StudentSponsor> existingMapping = studentSponsorRepository
                .findByStudentIdAndSponsorIdAndIsActiveTrue(studentId, defaultSponsor.getSponsorId());
        if (existingMapping.isEmpty()) {
            StudentSponsor studentSponsor = StudentSponsor.builder()
                    .studentId(studentId)
                    .sponsorId(defaultSponsor.getSponsorId())
                    .isActive(true)
                    .isDeleted(false)
                    .createdAt(java.time.LocalDate.now())
                    .build();
            studentSponsorRepository.save(studentSponsor);
        }
    }

    private String resolveParentStatusValue(String input) {
        if (input == null || input.isEmpty()) return null;
        ParentStatus resolved = ParentStatus.fromLabel(input);
        if (resolved != null) return resolved.getValue();
        try {
            return ParentStatus.fromValue(input).getValue();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private String resolveParentOccupationValue(String input) {
        if (input == null || input.isEmpty()) return null;
        for (ParentOccupation occ : ParentOccupation.values()) {
            if (occ.getLabel().equalsIgnoreCase(input) || occ.getValue().equals(input)) {
                return occ.getValue();
            }
        }
        return input;
    }

    private String resolveGenderValue(String gender) {
        if (gender == null || gender.isEmpty()) return null;
        for (Gender g : Gender.values()) {
            if (g.getLabel().equalsIgnoreCase(gender) || g.getValue().equals(gender)) {
                return g.getValue();
            }
        }
        return null;
    }

    private String resolveReligionValue(String religion) {
        if (religion == null || religion.isEmpty()) return null;
        Religion resolved = Religion.fromLabel(religion);
        return resolved != null ? resolved.getValue() : null;
    }

    private String resolveOrphanStatusValue(String orphanStatus) {
        if (orphanStatus == null || orphanStatus.isEmpty()) return null;
        OrphanStatus resolved = OrphanStatus.fromLabel(orphanStatus);
        return resolved != null ? resolved.getValue() : null;
    }

    private String resolveAdmissionTypeValue(String input) {
        if (input == null || input.isEmpty()) return "1";
        AdmissionType resolved = AdmissionType.fromLabel(input);
        if (resolved != null) return resolved.getValue();
        try {
            return AdmissionType.fromValue(input).getValue();
        } catch (IllegalArgumentException e) {
            return "1";
        }
    }

    private String resolveAcademicStatusValue(String input) {
        if (input == null || input.isEmpty()) return "1";
        StudentAcademicStatus resolved = StudentAcademicStatus.fromLabel(input);
        if (resolved != null) return resolved.getValue();
        try {
            return StudentAcademicStatus.fromValue(input).getValue();
        } catch (IllegalArgumentException e) {
            return "1";
        }
    }
}
