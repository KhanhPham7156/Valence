package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.request.ChangePasswordRequest;
import com.khanhpham.financetracker.dto.request.UserUpdateRequest;
import com.khanhpham.financetracker.dto.response.UserResponse;
import org.springframework.web.multipart.MultipartFile;

public interface UserService {
    UserResponse getCurrentUser(String username);
    UserResponse updateCurrentUser(String username, UserUpdateRequest userUpdateRequest);
    UserResponse changePassword(String username, ChangePasswordRequest changePasswordRequest);
    UserResponse uploadAvatar(String username, MultipartFile file);
    UserResponse deleteAvatar(String username);
}
