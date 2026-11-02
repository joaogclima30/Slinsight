package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import java.text.Normalizer;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class NomeLogradouro {

    private static final String PREFIXO =
            "^(rua|r|avenida|av|travessa|tv|alameda|estrada) +";

    private static final String[] UNIDADES = {
            "zero", "um", "dois", "tres", "quatro",
            "cinco", "seis", "sete", "oito", "nove",
            "dez", "onze", "doze", "treze", "quatorze",
            "quinze", "dez" ; 