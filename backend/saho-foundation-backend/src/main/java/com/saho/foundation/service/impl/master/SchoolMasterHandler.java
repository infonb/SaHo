package com.saho.foundation.service.impl.master;

import com.saho.foundation.dto.DependencyCountDto;
import com.saho.foundation.entity.DistrictMaster;
import com.saho.foundation.entity.MandalMaster;
import com.saho.foundation.entity.SchoolMaster;
import com.saho.foundation.exception.DuplicateResourceException;
import com.saho.foundation.exception.ResourceNotFoundException;
import com.saho.foundation.repository.DistrictRepository;
import com.saho.foundation.repository.MandalRepository;
import com.saho.foundation.repository.MasterDependencyCounter;
import com.saho.foundation.repository.SchoolRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class SchoolMasterHandler extends AbstractMasterHandler<SchoolMaster> {

    private final MasterDependencyCounter counter;
    private final MandalRepository mandalRepository;
    private final DistrictRepository districtRepository;

    public SchoolMasterHandler(SchoolRepository repository, MasterDependencyCounter counter,
                               MandalRepository mandalRepository,
                               DistrictRepository districtRepository) {
        super(repository);
        this.counter = counter;
        this.mandalRepository = mandalRepository;
        this.districtRepository = districtRepository;
    }

    @Override
    public String type() {
        return "school";
    }

    @Override
    public String displayName() {
        return "School";
    }

    @Override
    protected String searchColumn() {
        return "schName";
    }

    @Override
    protected Map<String, Object> toRecord(SchoolMaster entity) {
        MandalMaster mandal = entity.getMndlId() == null ? null
                : mandalRepository.findById(entity.getMndlId()).orElse(null);
        DistrictMaster district = mandal == null ? null
                : districtRepository.findById(mandal.getDistId()).orElse(null);

        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", entity.getSchId());
        record.put("name", entity.getSchName());
        record.put("address", entity.getSchAddress());
        record.put("mandalId", entity.getMndlId());
        record.put("mandalName", mandal == null ? "" : mandal.getMndlName());
        record.put("districtName", district == null ? "" : district.getDistName());
        record.put("headmasterName", entity.getHeadmasterName());
        record.put("headmasterPhone", entity.getHeadmasterPhone());
        record.put("margadarsiTeacherName", entity.getMargadarsiTeacherName());
        record.put("margadarsiTeacherPhone", entity.getMargadarsiTeacherPhone());
        return record;
    }

    @Override
    protected SchoolMaster fromBody(Map<String, Object> body) {
        return SchoolMaster.builder()
                .schName(titleCaseWords(requiredText(body, "name", "School name")))
                .schAddress(requiredText(body, "address", "School address"))
                .mndlId(requiredInt(body, "mandalId", "Mandal"))
                .headmasterName(titleCaseOptional(text(body, "headmasterName")))
                .headmasterPhone(text(body, "headmasterPhone"))
                .margadarsiTeacherName(titleCaseOptional(text(body, "margadarsiTeacherName")))
                .margadarsiTeacherPhone(text(body, "margadarsiTeacherPhone"))
                .isDeleted(false)
                .createdAt(LocalDateTime.now())
                .build();
    }

    @Override
    protected void applyUpdate(SchoolMaster entity, Map<String, Object> body) {
        entity.setSchName(titleCaseWords(requiredText(body, "name", "School name")));
        entity.setSchAddress(requiredText(body, "address", "School address"));
        entity.setMndlId(requiredInt(body, "mandalId", "Mandal"));
        entity.setHeadmasterName(titleCaseOptional(text(body, "headmasterName")));
        entity.setHeadmasterPhone(text(body, "headmasterPhone"));
        entity.setMargadarsiTeacherName(titleCaseOptional(text(body, "margadarsiTeacherName")));
        entity.setMargadarsiTeacherPhone(text(body, "margadarsiTeacherPhone"));
        entity.setUpdatedAt(LocalDateTime.now());
    }

    @Override
    protected void validate(Map<String, Object> body, SchoolMaster existing) {
        validateOptionalPhone(text(body, "headmasterPhone"));
        validateOptionalPhone(text(body, "margadarsiTeacherPhone"));
        Integer mandalId = requiredInt(body, "mandalId", "Mandal");
        if (!mandalRepository.existsById(mandalId)) {
            throw new ResourceNotFoundException("Mandal not found with id " + mandalId);
        }
        String name = requiredText(body, "name", "School name");
        SchoolRepository repo = (SchoolRepository) repository;
        repo.findBySchNameIgnoreCase(name).ifPresent(dup -> {
            if (existing == null || !dup.getSchId().equals(existing.getSchId())) {
                throw new DuplicateResourceException("School '" + name + "' already exists");
            }
        });
    }

    private static void validateOptionalPhone(String phone) {
        if (phone != null && !phone.isBlank() && !phone.matches("[0-9]{10}")) {
            throw new IllegalArgumentException("Phone number must contain exactly 10 digits.");
        }
    }

    private static String titleCaseOptional(String value) {
        return value == null || value.isBlank() ? value : titleCaseWords(value);
    }

    private static String titleCaseWords(String value) {
        return String.join("", Arrays.stream(value.split("(?<=\\s)|(?=\\s)"))
                .map(word -> word.isBlank() ? word
                        : word.substring(0, 1).toUpperCase(Locale.ROOT)
                        + word.substring(1).toLowerCase(Locale.ROOT))
                .toList());
    }

    @Override
    protected List<DependencyCountDto> getDependencies(SchoolMaster entity) {
        Integer id = entity.getSchId();
        return List.of(
                DependencyCountDto.builder().label("Students").count(counter.studentsBySchool(id)).build(),
                DependencyCountDto.builder().label("Reminders").count(counter.remindersBySchool(id)).build()
        );
    }

    @Override
    protected boolean isDeleted(SchoolMaster entity) {
        return Boolean.TRUE.equals(entity.getIsDeleted());
    }

    @Override
    protected void markDeleted(SchoolMaster entity) {
        entity.setIsDeleted(true);
        entity.setUpdatedAt(LocalDateTime.now());
    }
}
