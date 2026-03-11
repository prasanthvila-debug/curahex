# Spring Boot OTP Verification Implementation Reference

As requested, here is the Spring Boot REST API implementation for the OTP Verification System.

Since the current preview environment runs on a Node.js (Express) container, the live application has been updated using Express and React to match your exact requirements. However, you can use the code below to implement the backend in your Spring Boot + MySQL environment.

## 1. Entities

### `User.java`
```java
package com.example.eprescription.model;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String email;
    private String mobile;
    private String password;
    private String role;

    @Column(name = "is_verified")
    private boolean isVerified = false;
}
```

### `Otp.java`
```java
package com.example.eprescription.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "otps")
public class Otp {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "email_otp")
    private String emailOtp;

    @Column(name = "mobile_otp")
    private String mobileOtp;

    private int attempts = 0;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;
}
```

## 2. DTOs

### `RegisterRequest.java`
```java
package com.example.eprescription.dto;

import lombok.Data;

@Data
public class RegisterRequest {
    private String name;
    private String email;
    private String mobile;
    private String password;
    private String role;
}
```

### `VerifyOtpRequest.java`
```java
package com.example.eprescription.dto;

import lombok.Data;

@Data
public class VerifyOtpRequest {
    private Long userId;
    private String emailOtp;
    private String mobileOtp;
}
```

## 3. Services

### `OtpService.java`
```java
package com.example.eprescription.service;

import com.example.eprescription.model.Otp;
import com.example.eprescription.model.User;
import com.example.eprescription.repository.OtpRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Random;

@Service
public class OtpService {

    @Autowired
    private OtpRepository otpRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private SmsService smsService;

    public void generateAndSendOtp(User user) {
        Random random = new Random();
        String emailOtp = String.valueOf(100000 + random.nextInt(900000));
        String mobileOtp = String.valueOf(100000 + random.nextInt(900000));

        Otp otp = new Otp();
        otp.setUserId(user.getId());
        otp.setEmailOtp(emailOtp);
        otp.setMobileOtp(mobileOtp);
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(5));

        otpRepository.save(otp);

        // Send Email
        String emailBody = "Subject: Account Verification\n\nYour verification OTP is: " + emailOtp + "\nThis code will expire in 5 minutes.";
        emailService.sendEmail(user.getEmail(), "Account Verification", emailBody);

        // Send SMS
        String smsBody = "Your verification OTP for MediQR registration is " + mobileOtp + ".\nValid for 5 minutes.";
        smsService.sendSms(user.getMobile(), smsBody);
    }
}
```

### `AuthService.java`
```java
package com.example.eprescription.service;

import com.example.eprescription.dto.RegisterRequest;
import com.example.eprescription.dto.VerifyOtpRequest;
import com.example.eprescription.model.Otp;
import com.example.eprescription.model.User;
import com.example.eprescription.repository.OtpRepository;
import com.example.eprescription.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class AuthService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OtpRepository otpRepository;

    @Autowired
    private OtpService otpService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public Long registerUser(RegisterRequest request) {
        User user = new User();
        user.setName(request.getName());
        user.setEmail(request.getEmail());
        user.setMobile(request.getMobile());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(request.getRole());
        user.setVerified(false);

        user = userRepository.save(user);

        otpService.generateAndSendOtp(user);

        return user.getId();
    }

    public String verifyOtp(VerifyOtpRequest request) {
        Optional<Otp> optionalOtp = otpRepository.findTopByUserIdOrderByCreatedAtDesc(request.getUserId());

        if (optionalOtp.isEmpty()) {
            return "No OTP found for this user.";
        }

        Otp otp = optionalOtp.get();

        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            return "OTP has expired. Please request a new one.";
        }

        if (otp.getAttempts() >= 3) {
            return "Maximum OTP attempts reached. Please request a new one.";
        }

        if (!otp.getEmailOtp().equals(request.getEmailOtp()) || !otp.getMobileOtp().equals(request.getMobileOtp())) {
            otp.setAttempts(otp.getAttempts() + 1);
            otpRepository.save(otp);
            return "Invalid OTP.";
        }

        // OTP is valid
        User user = userRepository.findById(request.getUserId()).orElseThrow();
        user.setVerified(true);
        userRepository.save(user);

        return "VERIFIED";
    }

    public void resendOtp(Long userId) {
        User user = userRepository.findById(userId).orElseThrow();
        otpService.generateAndSendOtp(user);
    }
}
```

## 4. REST Controller

### `AuthController.java`
```java
package com.example.eprescription.controller;

import com.example.eprescription.dto.RegisterRequest;
import com.example.eprescription.dto.VerifyOtpRequest;
import com.example.eprescription.service.AuthService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    @Autowired
    private AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        Long userId = authService.registerUser(request);
        Map<String, Object> response = new HashMap<>();
        response.put("message", "User registered successfully. Please verify OTP.");
        response.put("userId", userId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@RequestBody VerifyOtpRequest request) {
        String result = authService.verifyOtp(request);
        Map<String, String> response = new HashMap<>();
        
        if ("VERIFIED".equals(result)) {
            response.put("status", "VERIFIED");
            response.put("message", "Account verified successfully. You can now login.");
            return ResponseEntity.ok(response);
        } else {
            response.put("error", result);
            return ResponseEntity.badRequest().body(response);
        }
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<?> resendOtp(@RequestBody Map<String, Long> request) {
        authService.resendOtp(request.get("userId"));
        Map<String, String> response = new HashMap<>();
        response.put("message", "OTP resent successfully.");
        return ResponseEntity.ok(response);
    }
}
```
