package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.exception.AvatarNotFoundException;
import com.khanhpham.financetracker.exception.FileTooLargeException;
import com.khanhpham.financetracker.exception.InvalidAvatarFileException;
import com.khanhpham.financetracker.service.AvatarStorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
public class LocalAvatarStorageServiceImpl implements AvatarStorageService {

    private static final Pattern SAFE_FILENAME_PATTERN =
            Pattern.compile("^[a-f0-9-]{36}\\.(jpg|png|webp)$");

    private static final MediaType MEDIA_TYPE_WEBP = MediaType.parseMediaType("image/webp");

    private final Path rootDir;
    private final long maxSizeBytes;

    public LocalAvatarStorageServiceImpl(
            @Value("${app.storage.avatar-dir:./uploads/avatars}") String avatarDir,
            @Value("${app.storage.avatar-max-bytes:2097152}") long maxSizeBytes) {
        this.rootDir = Path.of(avatarDir).toAbsolutePath().normalize();
        this.maxSizeBytes = maxSizeBytes;
    }

    @Override
    public String storeAvatar(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidAvatarFileException("Avatar file must not be empty");
        }
        if (file.getSize() > maxSizeBytes) {
            long maxMb = Math.max(1L, maxSizeBytes / (1024L * 1024L));
            throw new FileTooLargeException("Avatar file size must not exceed " + maxMb + " MB");
        }

        DetectedImageType imageType = detectImageType(file);
        String filename = UUID.randomUUID() + "." + imageType.extension;

        try {
            Files.createDirectories(rootDir);
            Path target = rootDir.resolve(filename).normalize();
            if (!target.startsWith(rootDir)) {
                throw new InvalidAvatarFileException("Invalid avatar destination path");
            }
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return AVATAR_URL_PREFIX + filename;
        } catch (IOException ex) {
            log.error("Failed to store avatar file {}", filename, ex);
            throw new IllegalStateException("Failed to store avatar image", ex);
        }
    }

    @Override
    public StoredAvatar loadAvatar(String filename) {
        if (filename == null || !SAFE_FILENAME_PATTERN.matcher(filename).matches()) {
            throw new AvatarNotFoundException("Avatar not found");
        }

        Path filePath = rootDir.resolve(filename).normalize();
        if (!filePath.startsWith(rootDir) || !Files.isRegularFile(filePath)) {
            throw new AvatarNotFoundException("Avatar not found");
        }

        try {
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new AvatarNotFoundException("Avatar not found");
            }
            return new StoredAvatar(resource, resolveMediaType(filename));
        } catch (MalformedURLException ex) {
            throw new AvatarNotFoundException("Avatar not found");
        }
    }

    @Override
    public void deleteAvatarByUrl(String avatarUrl) {
        if (avatarUrl == null || !avatarUrl.startsWith(AVATAR_URL_PREFIX)) {
            return;
        }
        String filename = avatarUrl.substring(AVATAR_URL_PREFIX.length());
        if (!SAFE_FILENAME_PATTERN.matcher(filename).matches()) {
            return;
        }
        Path filePath = rootDir.resolve(filename).normalize();
        if (!filePath.startsWith(rootDir)) {
            return;
        }
        try {
            Files.deleteIfExists(filePath);
        } catch (IOException ex) {
            log.warn("Could not delete old avatar file {}", filename, ex);
        }
    }

    private DetectedImageType detectImageType(MultipartFile file) {
        byte[] header = new byte[12];
        int bytesRead;
        try (InputStream inputStream = file.getInputStream()) {
            bytesRead = inputStream.readNBytes(header, 0, header.length);
        } catch (IOException ex) {
            throw new InvalidAvatarFileException("Unable to read avatar file");
        }

        if (bytesRead >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {
            return DetectedImageType.JPEG;
        }

        if (bytesRead >= 8
                && (header[0] & 0xFF) == 0x89
                && header[1] == 0x50
                && header[2] == 0x4E
                && header[3] == 0x47
                && header[4] == 0x0D
                && header[5] == 0x0A
                && header[6] == 0x1A
                && header[7] == 0x0A) {
            return DetectedImageType.PNG;
        }

        if (bytesRead >= 12
                && header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
                && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50) {
            return DetectedImageType.WEBP;
        }

        throw new InvalidAvatarFileException("Only JPEG, PNG, or WebP images are supported");
    }

    private MediaType resolveMediaType(String filename) {
        if (filename.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (filename.endsWith(".webp")) {
            return MEDIA_TYPE_WEBP;
        }
        return MediaType.IMAGE_JPEG;
    }

    private enum DetectedImageType {
        JPEG("jpg"),
        PNG("png"),
        WEBP("webp");

        final String extension;

        DetectedImageType(String extension) {
            this.extension = extension;
        }
    }
}
