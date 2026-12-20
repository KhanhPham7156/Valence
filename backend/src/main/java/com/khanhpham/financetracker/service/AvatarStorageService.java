package com.khanhpham.financetracker.service;

import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;

public interface AvatarStorageService {

    String AVATAR_URL_PREFIX = "/api/v1/users/avatars/";

    record StoredAvatar(Resource resource, MediaType mediaType) {}

    String storeAvatar(MultipartFile file);

    StoredAvatar loadAvatar(String filename);

    void deleteAvatarByUrl(String avatarUrl);
}
