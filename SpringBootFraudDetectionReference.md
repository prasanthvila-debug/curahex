# Spring Boot Fraud Detection Implementation Reference

As requested, here is the Spring Boot REST API implementation for the Fraud Detection System.

Since the current preview environment runs on a Node.js (Express) container, the live application has been updated using Express and React to match your exact requirements. However, you can use the code below to implement the backend in your Spring Boot + MySQL environment.

## 1. Entities

### `FraudLog.java`
```java
package com.example.eprescription.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "fraud_logs")
public class FraudLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "prescription_id")
    private String prescriptionId;

    @Column(name = "detected_issue")
    private String detectedIssue;

    @Column(name = "detected_time")
    private LocalDateTime detectedTime = LocalDateTime.now();

    @Column(name = "pharmacy_id")
    private Long pharmacyId;
}
```

### `ScanHistory.java`
```java
package com.example.eprescription.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "scan_history")
public class ScanHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "prescription_id")
    private String prescriptionId;

    @Column(name = "pharmacy_id")
    private Long pharmacyId;

    @Column(name = "scan_time")
    private LocalDateTime scanTime = LocalDateTime.now();
}
```

## 2. Repositories

### `FraudLogRepository.java`
```java
package com.example.eprescription.repository;

import com.example.eprescription.model.FraudLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FraudLogRepository extends JpaRepository<FraudLog, Long> {
}
```

### `ScanHistoryRepository.java`
```java
package com.example.eprescription.repository;

import com.example.eprescription.model.ScanHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;

public interface ScanHistoryRepository extends JpaRepository<ScanHistory, Long> {
    long countByPrescriptionIdAndScanTimeAfter(String prescriptionId, LocalDateTime time);
}
```

## 3. Service

### `FraudDetectionService.java`
```java
package com.example.eprescription.service;

import com.example.eprescription.model.FraudLog;
import com.example.eprescription.model.ScanHistory;
import com.example.eprescription.repository.FraudLogRepository;
import com.example.eprescription.repository.ScanHistoryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class FraudDetectionService {

    @Autowired
    private FraudLogRepository fraudLogRepository;

    @Autowired
    private ScanHistoryRepository scanHistoryRepository;

    public void logFraudAttempt(String prescriptionId, String issue, Long pharmacyId) {
        FraudLog log = new FraudLog();
        log.setPrescriptionId(prescriptionId);
        log.setDetectedIssue(issue);
        log.setPharmacyId(pharmacyId);
        fraudLogRepository.save(log);
    }

    public void logScan(String prescriptionId, Long pharmacyId) {
        if (pharmacyId != null) {
            ScanHistory scan = new ScanHistory();
            scan.setPrescriptionId(prescriptionId);
            scan.setPharmacyId(pharmacyId);
            scanHistoryRepository.save(scan);
        }
    }

    public boolean hasMultipleScans(String prescriptionId) {
        LocalDateTime twentyFourHoursAgo = LocalDateTime.now().minusHours(24);
        long scanCount = scanHistoryRepository.countByPrescriptionIdAndScanTimeAfter(prescriptionId, twentyFourHoursAgo);
        return scanCount > 5;
    }
}
```

## 4. Controller Updates

### `PrescriptionController.java`
```java
package com.example.eprescription.controller;

import com.example.eprescription.model.Prescription;
import com.example.eprescription.service.FraudDetectionService;
import com.example.eprescription.service.PrescriptionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/prescription")
@CrossOrigin(origins = "*")
public class PrescriptionController {

    @Autowired
    private PrescriptionService prescriptionService;

    @Autowired
    private FraudDetectionService fraudDetectionService;

    @GetMapping("/verify/{id}")
    public ResponseEntity<?> verifyPrescription(@PathVariable String id, @RequestHeader(value="Authorization", required=false) String token) {
        Map<String, Object> response = new HashMap<>();
        
        // Extract pharmacyId from token if available
        Long pharmacyId = extractPharmacyIdFromToken(token);

        Prescription prescription = prescriptionService.findById(id);

        // 1. Fake QR Code Check
        if (prescription == null) {
            fraudDetectionService.logFraudAttempt(id, "Fake QR Code / Prescription Not Found", pharmacyId);
            response.put("status", "INVALID");
            response.put("fraudRisk", "HIGH");
            response.put("reason", "Fake QR Code");
            return ResponseEntity.ok(response);
        }

        // 2. Tampered Prescription Check (Hash validation)
        boolean isValidHash = prescriptionService.validateHash(prescription);
        if (!isValidHash) {
            fraudDetectionService.logFraudAttempt(id, "Tampered Prescription Data", pharmacyId);
            response.put("status", "INVALID");
            response.put("fraudRisk", "HIGH");
            response.put("reason", "Tampered Prescription Data");
            return ResponseEntity.ok(response);
        }

        // 3. Expired Prescription Check (30 days)
        long daysBetween = ChronoUnit.DAYS.between(prescription.getCreatedAt(), LocalDateTime.now());
        if (daysBetween > 30) {
            fraudDetectionService.logFraudAttempt(id, "Expired Prescription", pharmacyId);
            response.put("status", "INVALID");
            response.put("fraudRisk", "HIGH");
            response.put("reason", "Expired Prescription");
            return ResponseEntity.ok(response);
        }

        // 4. Multiple Scans Check
        fraudDetectionService.logScan(id, pharmacyId);
        if (fraudDetectionService.hasMultipleScans(id)) {
            fraudDetectionService.logFraudAttempt(id, "Multiple Pharmacy Scans (>5 in 24h)", pharmacyId);
            response.put("status", "INVALID");
            response.put("fraudRisk", "HIGH");
            response.put("reason", "Multiple Pharmacy Scans Detected");
            return ResponseEntity.ok(response);
        }

        // Valid Prescription
        response.put("status", "VALID");
        response.put("fraudRisk", "LOW");
        response.put("doctorName", prescription.getDoctor().getUser().getName());
        response.put("patientName", prescription.getPatient().getUser().getName());
        response.put("medicines", prescriptionService.getMedicinesString(prescription));
        response.put("issuedDate", prescription.getCreatedAt());

        return ResponseEntity.ok(response);
    }

    private Long extractPharmacyIdFromToken(String token) {
        // Implement JWT parsing to extract pharmacy ID
        return 1L; // Placeholder
    }
}
```
