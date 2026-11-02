package io.github.joaogclima30.slinsight.localizacao;

import io.github.joaogclima30.slinsight.localizacao.dto.LocalizacaoRequest;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe validade matemática das coordenadas")
class LocalizacaoRequestValidationTests {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void prepararValidador() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void fecharValidador() {
        factory.close();
    }

    @ParameterizedTest(
            name = "quando latitude={0} e longitude={1}, então o DTO aceita os limites matemáticos"
    )
    @CsvSource({
            "0, 0",
            "-90, -180",
            "90, 180"
    })
    void deveAceitarLimitesMatematicos(
            String latitude,
            String longitude
    ) {
        var request = request(latitude, longitude);

        assertThat(validator.validate(request)).isEmpty();
    }

    @ParameterizedTest(
            name = "quando latitude={0} e longitude={1}, então aponta erro em {2}"
    )
    @CsvSource({
            "90.000001, 0, latitude",
            "-90.000001, 0, latitude",
            "0, 180.000001, longitude",
            "0, -180.000001, longitude",
            "1.1234567, 0, latitude"
    })
    void deveRejeitarCoordenadasInvalidas(
            String latitude,
            String longitude,
            String campo
    ) {
        var erros = validator.validate(
                request(latitude, longitude)
        );

        assertThat(erros).isNotEmpty();

        assertThat(erros)
                .extracting(erro -> erro.getPropertyPath().toString())
                .contains(campo);
    }

    private LocalizacaoRequest request(
            String latitude,
            String longitude
    ) {
        return new LocalizacaoRequest(
                "Endereço de teste",
                null,
                null,
                null,
                "São Luís",
                "MA",
                null,
                new BigDecimal(latitude),
                new BigDecimal(longitude)
        );
    }
}