package com.stu.marketplace.identity.exception;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.Getter;

/** Lỗi gắn với một ô nhập: trả về data = { field: message } giống lỗi validation để client gắn vào đúng ô. */
@Getter
public class FieldException extends AppException {

    private final String field;

    public FieldException(String field, String message) {
        this(ErrorCode.BAD_REQUEST, field, message);
    }

    public FieldException(ErrorCode code, String field, String message) {
        super(code, message);
        this.field = field;
    }
}
