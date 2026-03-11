# Spring Boot Implementation Reference

As requested, here is the Spring Boot REST API implementation for the Prescription Verification System. 

Since the current preview environment runs on a Node.js (Express) container, the live application has been updated using Express and React to match your exact requirements. However, you can use the code below to implement the backend in your Spring Boot + MySQL environment.

## 1. Prescription Entity (`Prescription.java`)

```java
package com.example.eprescription.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "prescriptions")
public class Prescription {

    @Id
    @Column(name = "prescription_id")
    private String prescriptionId;

    @Column(name = "doctor_id")
    private String doctorId;

    @Column(name = "patient_id")
    private String patientId;

    @Column(name = "medicines", columnDefinition = "TEXT")
    private String medicines;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "hash_value")
    private String hashValue;
    
    // Additional fields for relationships (Doctor, Patient) can be mapped here
    @ManyToOne
    @JoinColumn(name = "doctor_id", insertable = false, updatable = false)
    private Doctor doctor;

    @ManyToOne
    @JoinColumn(name = "patient_id", insertable = false, updatable = false)
    private Patient patient;
}
```

## 2. Verification Response DTO (`VerificationResponse.java`)

```java
package com.example.eprescription.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class VerificationResponse {
    private String status; // "VALID" or "INVALID"
    private String doctorName;
    private String patientName;
    private String medicines;
    private String issuedDate;
}
```

## 3. Prescription Service (`PrescriptionService.java`)

```java
package com.example.eprescription.service;

import com.example.eprescription.dto.VerificationResponse;
import com.example.eprescription.model.Prescription;
import com.example.eprescription.repository.PrescriptionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Optional;

@Service
public class PrescriptionService {

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    public VerificationResponse verifyPrescription(String prescriptionId) {
        Optional<Prescription> optionalPrescription = prescriptionRepository.findById(prescriptionId);

        if (optionalPrescription.isEmpty()) {
            return VerificationResponse.builder().status("INVALID").build();
        }

        Prescription prescription = optionalPrescription.get();

        // Recompute the SHA-256 hash
        // Ensure the data string matches exactly how it was hashed during creation
        String dataToHash = prescription.getDoctorId() + "-" + 
                            prescription.getPatientId() + "-" + 
                            prescription.getPrescriptionId() + "-" + 
                            prescription.getCreatedAt().toString() + "-" + 
                            prescription.getMedicines();

        String computedHash = computeSHA256(dataToHash);

        if (computedHash.equals(prescription.getHashValue())) {
            return VerificationResponse.builder()
                    .status("VALID")
                    .doctorName(prescription.getDoctor().getName())
                    .patientName(prescription.getPatient().getName())
                    .medicines(prescription.getMedicines())
                    .issuedDate(prescription.getCreatedAt().toString())
                    .build();
        } else {
            return VerificationResponse.builder().status("INVALID").build();
        }
    }

    private String computeSHA256(String data) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encodedhash = digest.digest(data.getBytes(StandardCharsets.UTF_8));
            return bytesToHex(encodedhash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not found", e);
        }
    }

    private String bytesToHex(byte[] hash) {
        StringBuilder hexString = new StringBuilder(2 * hash.length);
        for (byte b : hash) {
            String hex = Integer.toHexString(0xff & b);
            if (hex.length() == 1) {
                hexString.append('0');
            }
            hexString.append(hex);
        }
        return hexString.toString();
    }
}
```

## 4. REST Controller (`PrescriptionController.java`)

```java
package com.example.eprescription.controller;

import com.example.eprescription.dto.VerificationResponse;
import com.example.eprescription.service.PrescriptionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/prescription")
@CrossOrigin(origins = "*") // Configure according to your frontend URL
public class PrescriptionController {

    @Autowired
    private PrescriptionService prescriptionService;

    @GetMapping("/verify/{id}")
    public ResponseEntity<VerificationResponse> verifyPrescription(@PathVariable String id) {
        VerificationResponse response = prescriptionService.verifyPrescription(id);
        return ResponseEntity.ok(response);
    }
}
```
