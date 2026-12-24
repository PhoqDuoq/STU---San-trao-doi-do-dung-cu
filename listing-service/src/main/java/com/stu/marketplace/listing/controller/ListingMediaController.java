package com.stu.marketplace.listing.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.listing.service.ListingMediaService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/listings/media")
@RequiredArgsConstructor
public class ListingMediaController {

    private final ListingMediaService mediaService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<Map<String, String>>> uploadVideo(@RequestParam("file") MultipartFile file) {
        String url = mediaService.storeVideo(file);
        return ResponseEntity.ok(ApiResponse.success(Map.of("storageKey", url, "mimeType", file.getContentType())));
    }

    // Trả Resource để Spring tự xử lý Range (tua video).
    @GetMapping("/{name:.+}")
    public ResponseEntity<Resource> getMedia(@PathVariable String name) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(ListingMediaService.contentType(name)))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .body(mediaService.load(name));
    }
}
