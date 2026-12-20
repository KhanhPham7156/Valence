package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.dto.request.ChangePasswordRequest;
import com.khanhpham.financetracker.dto.request.UserUpdateRequest;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.service.AvatarStorageService;
import com.khanhpham.financetracker.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/v1/users")
public class UsersController {

    private final UserService userService;
    private final AvatarStorageService avatarStorageService;

    @Autowired
    public UsersController(UserService userService, AvatarStorageService avatarStorageService) {
        this.userService = userService;
        this.avatarStorageService = avatarStorageService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser(Authentication authentication) {
        String username = resolveUsername(authentication);
        UserResponse response = userService.getCurrentUser(username);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/me")
    public ResponseEntity<UserResponse> updateCurrentUser(Authentication authentication,
            @Valid @RequestBody UserUpdateRequest userUpdate) {
        String username = resolveUsername(authentication);
        UserResponse response = userService.updateCurrentUser(username, userUpdate);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/me/change-password")
    public ResponseEntity<UserResponse> changePassword(Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest changePasswordRequest) {
        String username = resolveUsername(authentication);
        UserResponse response = userService.changePassword(username, changePasswordRequest);
        return ResponseEntity.ok(response);
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UserResponse> uploadAvatar(Authentication authentication,
            @RequestParam("file") MultipartFile file) {
        String username = resolveUsername(authentication);
        UserResponse response = userService.uploadAvatar(username, file);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<UserResponse> deleteAvatar(Authentication authentication) {
        String username = resolveUsername(authentication);
        UserResponse response = userService.deleteAvatar(username);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/avatars/{filename}")
    public ResponseEntity<Resource> getAvatar(@PathVariable String filename) {
        AvatarStorageService.StoredAvatar stored = avatarStorageService.loadAvatar(filename);
        return ResponseEntity.ok()
                .contentType(stored.mediaType())
                .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                .header("X-Content-Type-Options", "nosniff")
                .body(stored.resource());
    }

    private String resolveUsername(Authentication authentication) {
        return (authentication != null) ? authentication.getName()
                : SecurityContextHolder.getContext().getAuthentication().getName();
    }
}
