package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.entity.MessageType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Ảnh và tệp gửi trong chat, lưu ra đĩa (theo mẫu AvatarService).
 * messages.content của tin IMAGE/FILE là "tên file server sinh/tên gốc"; chỉ người trong cuộc trò chuyện tải được.
 */
@Service
public class ChatFileService {

    public static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Map<String, String> IMAGE_TYPES = Map.of("jpg", "image/jpeg", "png", "image/png", "webp", "image/webp", "gif", "image/gif");
    private static final Set<String> FILE_EXTS = Set.of("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "zip", "rar");
    /** Tên file do server sinh (UUID): chặn path traversal. */
    private static final Pattern CONTENT = Pattern.compile("([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.([a-z]{3,4}))/(.+)", Pattern.DOTALL);

    private final Path root;

    public ChatFileService(@Value("${stu.chat.upload-dir:uploads/chat}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    public record Stored(MessageType type, String content) {
    }

    public record Download(Resource resource, String name, String contentType) {
    }

    /** Ảnh nhận theo magic bytes, tệp nhận theo đuôi; không tin Content-Type của trình duyệt. */
    public Stored store(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Tệp trống hoặc chưa chọn tệp.");
        if (file.getSize() > MAX_BYTES) throw tooLarge();
        String name = cleanName(file.getOriginalFilename());
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
        try {
            byte[] bytes = file.getBytes();
            String image = sniffImage(bytes);
            if (image == null && !FILE_EXTS.contains(ext)) {
                throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ gửi được ảnh JPG, PNG, WebP, GIF hoặc tệp PDF, Word, Excel, PowerPoint, TXT, ZIP, RAR.");
            }
            String stored = UUID.randomUUID() + "." + (image != null ? image : ext);
            Files.createDirectories(root);
            Files.write(root.resolve(stored), bytes);
            return new Stored(image != null ? MessageType.IMAGE : MessageType.FILE, stored + "/" + name);
        } catch (IOException e) {
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Không lưu được tệp.");
        }
    }

    public Download load(String content) {
        Matcher parts = CONTENT.matcher(content);
        if (!parts.matches()) throw new AppException(ErrorCode.NOT_FOUND);
        Path path = root.resolve(parts.group(1));
        if (!Files.isRegularFile(path)) throw new AppException(ErrorCode.NOT_FOUND, "Tệp không còn trên máy chủ.");
        return new Download(new FileSystemResource(path), parts.group(3), IMAGE_TYPES.getOrDefault(parts.group(2), "application/octet-stream"));
    }

    /** Phần người dùng được thấy của content: tên gốc của tệp, hoặc chính nội dung nếu là tin chữ. */
    public static String visibleContent(MessageType type, String content) {
        if (type != MessageType.IMAGE && type != MessageType.FILE) return content;
        Matcher parts = CONTENT.matcher(content);
        return parts.matches() ? parts.group(3) : content;
    }

    public static AppException tooLarge() {
        return new AppException(ErrorCode.BAD_REQUEST, "Tệp vượt quá 10MB.");
    }

    private static String cleanName(String original) {
        String name = original == null ? "" : original.substring(Math.max(original.lastIndexOf('/'), original.lastIndexOf('\\')) + 1)
                .replaceAll("\\p{Cntrl}", "").trim();
        if (name.isEmpty()) return "tep";
        return name.length() <= 150 ? name : name.substring(name.length() - 150); // giữ phần cuối để còn đuôi file
    }

    static String sniffImage(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "jpg";
        if (b.length >= 8 && Arrays.equals(Arrays.copyOf(b, 8), new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'})) return "png";
        String head = new String(b, 0, Math.min(b.length, 12), StandardCharsets.ISO_8859_1);
        if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return "gif";
        if (head.length() == 12 && head.startsWith("RIFF") && head.endsWith("WEBP")) return "webp";
        return null;
    }
}
