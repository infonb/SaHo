package com.saho.foundation.controller;

import com.saho.foundation.dto.GuardianDto;
import com.saho.foundation.entity.Guardian;
import com.saho.foundation.repository.GuardianRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/guardians")
@RequiredArgsConstructor
public class GuardianController {

    private final GuardianRepository guardianRepository;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GuardianDto createGuardian(@RequestBody GuardianDto dto) {
        String fullName = normalizeGuardianName(dto.getFullName());
        String phoneNumber = normalizeOptionalPhone(dto.getPhoneNumber());
        guardianRepository.createOrUpdateGuardian(
                null,
                fullName,
                phoneNumber,
                dto.getRelationshipId(),
                dto.getOcc(),
                dto.getAddr()
        );
        Guardian guardian = guardianRepository.findTopByFullNameAndPhoneNumberOrderByGuardianIdDesc(
                fullName,
                phoneNumber
        ).orElseThrow(() -> new IllegalStateException("Guardian not found after create"));
        return toDto(guardian);
    }

    @PutMapping("/{guardianId}")
    public GuardianDto updateGuardian(@PathVariable Integer guardianId, @RequestBody GuardianDto dto) {
        String fullName = normalizeGuardianName(dto.getFullName());
        String phoneNumber = normalizeOptionalPhone(dto.getPhoneNumber());
        guardianRepository.createOrUpdateGuardian(
                guardianId,
                fullName,
                phoneNumber,
                dto.getRelationshipId(),
                dto.getOcc(),
                dto.getAddr()
        );
        return guardianRepository.findById(guardianId)
                .map(this::toDto)
                .orElseGet(() -> guardianRepository.findTopByFullNameAndPhoneNumberOrderByGuardianIdDesc(
                        fullName,
                        phoneNumber
                ).map(this::toDto).orElseThrow(() -> new IllegalStateException("Guardian not found after update")));
    }

    private String normalizeGuardianName(String fullName) {
        return fullName == null || fullName.isBlank() ? "Unknown" : fullName.trim();
    }

    private String normalizeOptionalPhone(String phoneNumber) {
        return phoneNumber == null || phoneNumber.isBlank() ? null : phoneNumber.trim();
    }

    @GetMapping("/{guardianId}")
    public GuardianDto getGuardian(@PathVariable Integer guardianId) {
        return guardianRepository.findById(guardianId)
                .map(this::toDto)
                .orElseThrow(() -> new IllegalStateException("Guardian not found with id: " + guardianId));
    }

    private GuardianDto toDto(Guardian guardian) {
        return GuardianDto.builder()
                .guardianId(guardian.getGuardianId())
                .fullName(guardian.getFullName())
                .phoneNumber(guardian.getPhoneNumber())
                .relationshipId(guardian.getRelationshipId())
                .occ(guardian.getOcc())
                .addr(guardian.getAddr())
                .isDeleted(guardian.getIsDeleted())
                .createdAt(guardian.getCreatedAt())
                .updatedAt(guardian.getUpdatedAt())
                .build();
    }

}
