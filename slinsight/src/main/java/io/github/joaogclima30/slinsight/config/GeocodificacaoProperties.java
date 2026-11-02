package io.github.joaogclima30.slinsight.config;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.validation.annotation.Validated;

import java.net.URI;

@Component
@ConfigurationProperties(prefix = "geocodificacao")
@Validated
@Getter
@Setter
public class GeocodificacaoProperties {

    @NotNull
    private URI baseUrl;

    @NotBlank
    private String userAgent;

    @AssertTrue(
            message = "A URL da geocodificação deve usar HTTP ou HTTPS e possuir um host"
    )
    public boolean isUrlValida() {
        if (baseUrl == null) {
            return true;
        }

        String protocolo = baseUrl.getScheme();

        return ("https".equalsIgnoreCase(protocolo)
                || "http".equalsIgnoreCase(protocolo))
                && baseUrl.getHost() != null
                && baseUrl.getUserInfo() == null
                && baseUrl.getQuery() == null
                && baseUrl.getFragment() == null;
    }
}