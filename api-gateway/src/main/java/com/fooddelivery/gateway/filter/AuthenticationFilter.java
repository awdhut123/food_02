package com.fooddelivery.gateway.filter;

import com.fooddelivery.gateway.config.RouteValidator;
import com.fooddelivery.gateway.util.JwtUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;

@Component
@Slf4j
public class AuthenticationFilter extends AbstractGatewayFilterFactory<AuthenticationFilter.Config> {

    @Autowired
    private RouteValidator routeValidator;

    @Autowired
    private JwtUtil jwtUtil;

    // Role-based route restrictions: path pattern -> allowed roles
    // Routes not listed here are accessible to any authenticated user
    private static final List<RoleRule> ROLE_RULES = List.of(
            // Admin-only endpoints
            new RoleRule("/api/users/toggle-active", null, List.of("ADMIN")),
            new RoleRule("/api/delivery/agents", HttpMethod.GET, List.of("ADMIN")),
            new RoleRule("/api/delivery/all", HttpMethod.GET, List.of("ADMIN")),

            // Restaurant owner (and admin) endpoints
            new RoleRule("/api/orders/restaurant/", HttpMethod.GET, List.of("RESTAURANT_OWNER", "ADMIN")),
            new RoleRule("/api/restaurants/menu", HttpMethod.POST, List.of("RESTAURANT_OWNER", "ADMIN")),
            new RoleRule("/api/restaurants/menu", HttpMethod.PUT, List.of("RESTAURANT_OWNER", "ADMIN")),
            new RoleRule("/api/restaurants/menu", HttpMethod.DELETE, List.of("RESTAURANT_OWNER", "ADMIN")),
            new RoleRule("/api/restaurants/menu/all", HttpMethod.GET, List.of("RESTAURANT_OWNER", "ADMIN")),

            // Delivery agent-only endpoints
            new RoleRule("/api/delivery/accept", null, List.of("DELIVERY_AGENT", "ADMIN")),
            new RoleRule("/api/delivery/status", null, List.of("DELIVERY_AGENT", "ADMIN")),
            new RoleRule("/api/delivery/available", HttpMethod.GET, List.of("DELIVERY_AGENT", "ADMIN")),
            new RoleRule("/api/delivery/my-deliveries", HttpMethod.GET, List.of("DELIVERY_AGENT", "ADMIN"))
    );

    public AuthenticationFilter() {
        super(Config.class);
    }

    @Override
    public GatewayFilter apply(Config config) {
        return ((exchange, chain) -> {
            ServerHttpRequest request = exchange.getRequest();

            if (routeValidator.isSecured.test(request)) {
                if (!request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
                    return onError(exchange, "Missing authorization header", HttpStatus.UNAUTHORIZED);
                }

                String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
                if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                    return onError(exchange, "Invalid authorization header", HttpStatus.UNAUTHORIZED);
                }

                String token = authHeader.substring(7);

                try {
                    if (!jwtUtil.validateToken(token)) {
                        return onError(exchange, "Invalid or expired token", HttpStatus.UNAUTHORIZED);
                    }

                    // Add user info to headers for downstream services
                    String username = jwtUtil.getUsernameFromToken(token);
                    String role = jwtUtil.getRoleFromToken(token);
                    Long userId = jwtUtil.getUserIdFromToken(token);

                    // Check role-based access
                    if (!isRoleAuthorized(request, role)) {
                        log.warn("Access denied for role {} on path {}", role, request.getURI().getPath());
                        return onError(exchange, "Forbidden: insufficient role", HttpStatus.FORBIDDEN);
                    }

                    ServerHttpRequest modifiedRequest = request.mutate()
                            .header("X-User-Email", username)
                            .header("X-User-Role", role)
                            .header("X-User-Id", String.valueOf(userId))
                            .build();

                    return chain.filter(exchange.mutate().request(modifiedRequest).build());

                } catch (Exception e) {
                    log.error("Error validating token: {}", e.getMessage());
                    return onError(exchange, "Unauthorized access", HttpStatus.UNAUTHORIZED);
                }
            }

            return chain.filter(exchange);
        });
    }

    private boolean isRoleAuthorized(ServerHttpRequest request, String role) {
        String path = request.getURI().getPath();
        HttpMethod method = request.getMethod();

        for (RoleRule rule : ROLE_RULES) {
            if (path.contains(rule.pathPattern)) {
                if (rule.method == null || rule.method.equals(method)) {
                    return rule.allowedRoles.contains(role);
                }
            }
        }
        // No rule matched — allow any authenticated user
        return true;
    }

    private Mono<Void> onError(ServerWebExchange exchange, String message, HttpStatus httpStatus) {
        exchange.getResponse().setStatusCode(httpStatus);
        log.error("Authentication error: {}", message);
        return exchange.getResponse().setComplete();
    }

    public static class Config {
        // Configuration properties if needed
    }

    private record RoleRule(String pathPattern, HttpMethod method, List<String> allowedRoles) {}
}
