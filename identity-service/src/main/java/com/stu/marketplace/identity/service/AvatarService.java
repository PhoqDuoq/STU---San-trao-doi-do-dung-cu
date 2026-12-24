package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.exception.FieldException;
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
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/** Lưu ảnh đại diện ra đĩa (theo mẫu ListingMediaService); DB chỉ giữ PUBLIC_PREFIX + tên file. */
@Slf4j
@Service
public class AvatarService {

    public static final String PUBLIC_PREFIX = "/api/v1/users/avatars/";
    public static final long MAX_BYTES = 2L * 1024 * 1024;
    static final Map<String, String> EXT_TYPES = Map.of("jpg", "image/jpeg", "png", "image/png", "webp", "image/webp");
    /** Tên file do server sinh (UUID): chặn path traversal và URL ngoài. */
    public static final Pattern STORED_NAME = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)");

    private final Path root;

    public AvatarService(@Value("${stu.avatar.dir:uploads/avatars}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    /** Lưu ảnh, trả về URL công khai. Loại ảnh lấy từ magic bytes, không tin Content-Type. */
    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new FieldException("avatar", "Chưa chọn ảnh.");
        if (file.getSize() > MAX_BYTES) throw new FieldException("avatar", "Ảnh vượt quá 2MB.");
        byte[] bytes;
        try (InputStream in = file.getInputStream()) {
            bytes = in.readNBytes((int) MAX_BYTES + 1);
        } catch (IOException e) {
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Không đọc được ảnh.");
        }
        if (bytes.length > MAX_BYTES) throw new FieldException("avatar", "Ảnh vượt quá 2MB.");
        String ext = sniff(bytes);
        if (ext == null) throw new FieldException("avatar", "Chỉ nhận ảnh JPG, PNG hoặc WebP.");
        String name = UUID.randomUUID() + "." + ext;
        try {
            Files.createDirectories(root);
            Files.write(root.resolve(name), bytes);
        } catch (IOException e) {
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Không lưu được ảnh.");
        }
        return PUBLIC_PREFIX + name;
    }

    static String sniff(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "jpg";
        if (b.length >= 8 && Arrays.equals(Arrays.copyOf(b, 8), new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'})) return "png";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "webp";
        return null;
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

    public static boolean isStoredUrl(String url) {
        return url != null && url.startsWith(PUBLIC_PREFIX) && STORED_NAME.matcher(url.substring(PUBLIC_PREFIX.length())).matches();
    }

    /** Xoá file cũ nếu là ảnh do service này lưu; lỗi xoá chỉ ghi log (file mồ côi không ảnh hưởng người dùng). */
    public void deleteIfStored(String url) {
        if (!isStoredUrl(url)) return;
        try {
            Files.deleteIfExists(root.resolve(url.substring(PUBLIC_PREFIX.length())));
        } catch (IOException e) {
            log.warn("Không xoá được ảnh đại diện cũ {}", url);
        }
    }
}
