package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/** Lưu ảnh và video tin đăng ra đĩa; DB chỉ giữ đường dẫn PUBLIC_PREFIX + tên file. */
@Slf4j
@Service
public class ListingMediaService {

    public static final String PUBLIC_PREFIX = "/api/v1/listings/media/";
    public static final long MAX_VIDEO_BYTES = 50L * 1024 * 1024;
    static final Map<String, String> VIDEO_TYPES = Map.of("video/mp4", "mp4", "video/webm", "webm", "video/quicktime", "mov");
    static final Map<String, String> EXT_TYPES = Map.of("mp4", "video/mp4", "webm", "video/webm", "mov", "video/quicktime",
            "jpg", "image/jpeg", "png", "image/png", "webp", "image/webp", "gif", "image/gif");
    static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;
    // Không nhận SVG: file SVG mở trực tiếp chạy được script.
    static final Map<String, String> IMAGE_TYPES = Map.of("image/jpeg", "jpg", "image/png", "png", "image/webp", "webp", "image/gif", "gif");
    /** Tên file do server sinh (UUID), nên đường dẫn hợp lệ chỉ có dạng này: chặn path traversal và URL ngoài. */
    public static final Pattern STORED_NAME = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(mp4|webm|mov|jpg|png|webp|gif)");

    private final Path root;

    public ListingMediaService(@Value("${stu.media.dir:uploads/listing-media}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    public String storeVideo(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Chưa chọn video.");
        String ext = VIDEO_TYPES.get(file.getContentType());
        if (ext == null) throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ nhận video MP4, WebM hoặc MOV.");
        if (file.getSize() > MAX_VIDEO_BYTES) throw new AppException(ErrorCode.BAD_REQUEST, "Video vượt quá 50MB.");
        String name = UUID.randomUUID() + "." + ext;
        try (InputStream in = file.getInputStream()) {
            Files.createDirectories(root);
            Files.copy(in, root.resolve(name), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Không lưu được video.");
        }
        return PUBLIC_PREFIX + name;
    }

    /** Ảnh gửi lên dạng data URL thì ghi ra file và trả đường dẫn; ảnh đã lưu (sửa tin) giữ nguyên. Để base64 trong DB thì mỗi danh sách tin nặng vài MB. */
    public String storeImage(String key) {
        if (key == null || !key.startsWith("data:")) return key;
        int comma = key.indexOf(";base64,");
        String ext = comma < 0 ? null : IMAGE_TYPES.get(key.substring("data:".length(), comma));
        if (ext == null) throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF.");
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(key.substring(comma + ";base64,".length()));
        } catch (IllegalArgumentException e) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Ảnh không hợp lệ.");
        }
        if (bytes.length > MAX_IMAGE_BYTES) throw new AppException(ErrorCode.BAD_REQUEST, "Ảnh vượt quá 5MB.");
        String name = UUID.randomUUID() + "." + ext;
        try {
            Files.createDirectories(root);
            Files.write(root.resolve(name), bytes);
        } catch (IOException e) {
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Không lưu được ảnh.");
        }
        return PUBLIC_PREFIX + name;
    }

    public Resource load(String name) {
        if (!STORED_NAME.matcher(name).matches()) throw new AppException(ErrorCode.NOT_FOUND);
        Path path = root.resolve(name);
        if (!Files.isRegularFile(path)) throw new AppException(ErrorCode.NOT_FOUND);
        return new FileSystemResource(path);
    }

    public static String contentType(String name) {
        return EXT_TYPES.getOrDefault(name.substring(name.lastIndexOf('.') + 1), "application/octet-stream");
    }

    /** Video chỉ hợp lệ khi trỏ về file do chính service này lưu. */
    public static boolean isStoredVideoUrl(String url) {
        return isStoredUrl(url) && contentType(url).startsWith("video/");
    }

    public static boolean isStoredUrl(String url) {
        return url != null && url.startsWith(PUBLIC_PREFIX) && STORED_NAME.matcher(url.substring(PUBLIC_PREFIX.length())).matches();
    }

    /** Lỗi xoá chỉ ghi log: file mồ côi không ảnh hưởng người dùng. */
    public void deleteIfStored(String url) {
        if (!isStoredUrl(url)) return;
        try {
            Files.deleteIfExists(root.resolve(url.substring(PUBLIC_PREFIX.length())));
        } catch (IOException e) {
            log.warn("Không xoá được file {}", url);
        }
    }
}
