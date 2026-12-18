package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

public final class NomeLogradouro {

    private static final String PREFIXO =
            "^(rua|r|avenida|av|travessa|tv|alameda|estrada) +";

    private static final Pattern DIGITOS = Pattern.compile("[0-9]+");

    private static final Pattern TIPO_LOGRADOURO =
            Pattern.compile(PREFIXO, Pattern.CASE_INSENSITIVE);

    private static final String[] UNIDADES = {
            "zero", "um", "dois", "tres", "quatro",
            "cinco", "seis", "sete", "oito", "nove",
            "dez", "onze", "doze", "treze", "quatorze",
            "quinze", "dezesseis", "dezessete", "dezoito", "dezenove" };

    private static final String[] DEZENAS = {
            "vinte", "trinta", "quarenta", "cinquenta", "sessenta",
            "setenta", "oitenta", "noventa"
    };

    private static final String[] CENTENAS = {
            "cem", "duzentos", "trezentos", "quatrocentos", "quinhentos",
            "seiscentos", "setecentos", "oitocentos", "novecentos"
    };

    private static final Map<String, Integer> NUMEROS_POR_EXTENSO =
            IntStream.rangeClosed(0, 9999)
                    .boxed()
                    .collect(Collectors.toUnmodifiableMap(
                            NomeLogradouro::porExtenso,
                            numero -> numero));

    private NomeLogradouro() {
    }

    private static String porExtenso(int numero) {
        if (numero < UNIDADES.length) {
            return UNIDADES[numero];
        }

        if (numero < 100) {
            String dezena = DEZENAS[numero / 10 - 2];
            int resto = numero % 10;
            return resto == 0 ? dezena : dezena + " e " + porExtenso(resto);
        }

        if (numero < 1000) {
            int resto = numero % 100;
            String centena = CENTENAS[numero / 100 - 1];
            if (resto == 0) {
                return centena;
            }
            return (numero < 200 ? "cento" : centena) + " e " + porExtenso(resto);
        }

        int milhares = numero / 1000;
        int resto = numero % 1000;
        String milhar = milhares == 1 ? "mil" : porExtenso(milhares) + " mil";
        if (resto == 0) {
            return milhar;
        }
        String separador = resto < 100 || resto % 100 == 0 ? " e " : " ";
        return milhar + separador + porExtenso(resto);
    }

    public static String normalizar(String nome) {
        if (nome == null) {
            return "";
        }

        String chave = Normalizer.normalize(nome.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replaceAll("[^\\p{L}\\p{N}]+", " ")
                .trim()
                .replaceFirst(PREFIXO, "");

        return DIGITOS.matcher(chave).replaceAll(ocorrencia -> {
            String digitos = ocorrencia.group();
            String semZerosIniciais = digitos.replaceFirst("^0+(?=[0-9])", "");
            return semZerosIniciais.length() <= 4
                    ? porExtenso(Integer.parseInt(semZerosIniciais))
                    : digitos;
        });
    }

    public static String paraBusca(String nome) {
        if (nome == null || nome.isBlank()) {
            return nome;
        }

        var tipo = TIPO_LOGRADOURO.matcher(nome.strip());
        if (!tipo.find()) {
            return nome;
        }

        Integer numero = NUMEROS_POR_EXTENSO.get(normalizar(nome));
        if (numero == null) {
            return nome;
        }

        return tipo.group(1) + " " + numero;
    }
}
