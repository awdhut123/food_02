package com.fooddelivery.order.entity;

public enum OrderStatus {
    CREATED,
    PAID,
    CONFIRMED,
    PREPARING,
    READY_FOR_PICKUP,
    OUT_FOR_DELIVERY,
    DELIVERED,
    CANCELLED
}
