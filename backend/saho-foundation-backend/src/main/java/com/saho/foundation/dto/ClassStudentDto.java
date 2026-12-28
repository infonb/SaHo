package com.saho.foundation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClassStudentDto {

    private Integer studentAcademicId;
    private Integer studentId;
    private String admissionNo;
    private String fullName;
    private String status;
}
