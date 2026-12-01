import { supabase } from "./supabase.js";

// =====================================
// BASE 6 — DIAGNÓSTICO FINANCEIRO
// =====================================

const $ = id => document.getElementById(id);

let rendas = [];
let gastos = [];

// =====================================
// FUNÇÕES AUXILIARES
// =====================================

const moeda = valor =>
    Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });

const percentual = valor =>
    valor.toLocaleString("pt-BR", {
        maximumFractionDigits: 1
    }) + "%";

const centavos = item =>
    Math.round(Number(item.valor || 0) * 100);

const somar = lista =>
    lista.reduce(
        (total, item) => total + centavos(item),
        0
    ) / 100;

const arredondar = valor =>
    Math.round(valor * 100) / 100;

function texto(id, valor) {
    const elemento = $(id);

    if (elemento) {
        elemento.textContent = valor;
    }
}

function criarElemento(tag, conteudo, classe = "") {
    const elemento = document.createElement(tag);

    elemento.textContent = conteudo;

    if (classe) {
        elemento.className = classe;
    }

    return elemento;
}

// =====================================
// DATAS
// =====================================

function formatarDataLocal(data) {
    return (
        `${data.getFullYear()}-` +
        `${String(data.getMonth() + 1).padStart(2, "0")}-` +
        `${String(data.getDate()).padStart(2, "0")}`
    );
}

const hoje = new Date();

const dataHoje = formatarDataLocal(hoje);

const primeiroDiaMes = formatarDataLocal(
    new Date(
        hoje.getFullYear(),
        hoje.getMonth(),
        1
    )
);

const ultimoDiaMes = formatarDataLocal(
    new Date(
        hoje.getFullYear(),
        hoje.getMonth() + 1,
        0
    )
);

function dataBR(data) {
    if (!data) return "—";

    return data.slice(0, 10)
        .split("-")
        .reverse()
        .join("/");
}

function noPeriodo(data, inicio, fim) {
    if (typeof data !== "string") return false;

    const dia = data.slice(0, 10);

    return dia >= inicio && dia <= fim;
}

function dataRenda(renda) {
    return renda.status === "recebido"
        ? renda.data_recebimento || renda.data
        : renda.data;
}

function dataGasto(gasto) {
    return gasto.status === "pago"
        ? gasto.data_pagamento || gasto.data
        : gasto.data;
}

// =====================================
// CATEGORIAS
// =====================================

const categorias = {
    alimentacao: "Alimentação",
    moradia: "Moradia",
    transporte: "Transporte",
    saude: "Saúde",
    educacao: "Educação",
    lazer: "Lazer",
    dividas: "Dívidas e parcelas",
    outros: "Outros"
};

// =====================================
// ORIENTAÇÕES PERSONALIZADAS
// =====================================

// A equipe poderá alterar os limites
// e as mensagens posteriormente.

const orientacoes = {

    moradia: {
        limite: 50,
        mensagem:
            "Vale avaliar alternativas de moradia " +
            "ou negociar o aluguel, considerando " +
            "segurança, localização e transporte."
    },

    transporte: {
        limite: 30,
        mensagem:
            "Confira se existem trajetos, benefícios " +
            "ou meios de transporte mais econômicos " +
            "para sua rotina."
    },

    alimentacao: {
        limite: 40,
        mensagem:
            "Experimente planejar suas compras e " +
            "comparar preços, sem comprometer " +
            "uma alimentação adequada."
    },

    saude: {
        limite: 30,
        mensagem:
            "Confira benefícios e possibilidades " +
            "de atendimento acessível, sem " +
            "interromper cuidados necessários."
    },

    educacao: {
        limite: 30,
        mensagem:
            "Pesquise bolsas, descontos e " +
            "oportunidades gratuitas de estudo."
    },

    lazer: {
        limite: 20,
        mensagem:
            "Avalie alternativas de lazer mais " +
            "econômicas que permitam manter " +
            "seu bem-estar."
    },

    dividas: {
        limite: 30,
        mensagem:
            "Revise suas parcelas, juros e " +
            "possibilidades de negociação antes " +
            "de assumir novas dívidas."
    },

    outros: {
        limite: 30,
        mensagem:
            "Revise esses gastos para identificar " +
            "possibilidades de reorganização."
    }

};

// =====================================
// CRIAR FILTRO DE DATAS
// =====================================

function criarFiltro() {

    if ($("diagnostico-filtro")) return;

    const indicadores = document.querySelector(
        ".diagnostico-numeros"
    );

    if (!indicadores) return;

    const formulario = document.createElement("form");

    formulario.id = "diagnostico-filtro";

    formulario.style.cssText = `
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: 15px;
        margin: 20px 0;
    `;

    function criarCampo(id, titulo, valor) {

        const grupo = document.createElement("div");

        grupo.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 6px;
        `;

        const label = criarElemento("label", titulo);
        label.htmlFor = id;

        const input = document.createElement("input");

        input.type = "date";
        input.id = id;
        input.value = valor;
        input.required = true;

        input.style.cssText = `
            padding: 12px;
            border: 1px solid #b8c5ba;
            border-radius: 10px;
            font: inherit;
        `;

        grupo.append(label, input);

        return grupo;
    }

    const inicio = criarCampo(
        "diagnostico-data-inicio",
        "Data inicial",
        primeiroDiaMes
    );

    const fim = criarCampo(
        "diagnostico-data-fim",
        "Data final",
        ultimoDiaMes
    );

    const botao = criarElemento(
        "button",
        "Analisar período"
    );

    botao.type = "submit";

    botao.style.cssText = `
        padding: 12px 20px;
        border: none;
        border-radius: 10px;
        background: #147d52;
        color: white;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
    `;

    const limpar = criarElemento(
        "button",
        "Mês atual"
    );

    limpar.type = "button";

    limpar.style.cssText = `
        padding: 12px 20px;
        border: 1px solid #147d52;
        border-radius: 10px;
        background: transparent;
        color: #147d52;
        font: inherit;
        cursor: pointer;
    `;

    const mensagem = criarElemento("p", "");

    mensagem.id = "diagnostico-filtro-mensagem";

    mensagem.setAttribute("role", "status");

    mensagem.style.flexBasis = "100%";
    mensagem.style.color = "#b42318";

    formulario.append(
        inicio,
        fim,
        botao,
        limpar,
        mensagem
    );

    indicadores.parentNode.insertBefore(
        formulario,
        indicadores
    );

    formulario.addEventListener("submit", event => {
        event.preventDefault();
        aplicarFiltro();
    });

    limpar.addEventListener("click", () => {

        $("diagnostico-data-inicio").value =
            primeiroDiaMes;

        $("diagnostico-data-fim").value =
            ultimoDiaMes;

        aplicarFiltro();
    });

}

// =====================================
// CALCULAR INFORMAÇÕES FINANCEIRAS
// =====================================

function calcular(rendas, gastos, inicio, fim) {

    const recebidas = rendas.filter(renda =>
        renda.status === "recebido" &&
        noPeriodo(dataRenda(renda), inicio, fim)
    );

    const previstas = rendas.filter(renda =>
        renda.status === "previsto" &&
        noPeriodo(renda.data, inicio, fim)
    );

    const rendasAtrasadas = previstas.filter(renda =>
        renda.data.slice(0, 10) < dataHoje
    );

    const previstasValidas = previstas.filter(renda =>
        renda.data.slice(0, 10) >= dataHoje
    );

    const pagos = gastos.filter(gasto =>
        gasto.status === "pago" &&
        noPeriodo(dataGasto(gasto), inicio, fim)
    );

    const pendentes = gastos.filter(gasto =>
        gasto.status === "previsto" &&
        noPeriodo(gasto.data, inicio, fim)
    );

    const atrasadasAnteriores = gastos.filter(gasto =>
        gasto.status === "previsto" &&
        typeof gasto.data === "string" &&
        gasto.data.slice(0, 10) < inicio &&
        gasto.data.slice(0, 10) < dataHoje
    );

    // Identificar datas futuras confirmadas.

    const registrosInvalidos = [

        ...recebidas.filter(renda =>
            dataRenda(renda).slice(0, 10) > dataHoje
        ),

        ...pagos.filter(gasto =>
            dataGasto(gasto).slice(0, 10) > dataHoje
        )

    ];

    const recebido = somar(recebidas);
    const previsto = somar(previstas);
    const previstoValido = somar(previstasValidas);
    const rendaAtrasada = somar(rendasAtrasadas);

    const pago = somar(pagos);
    const pendente = somar(pendentes);

    const rendaTotal = arredondar(
        recebido + previsto
    );

    const totalGastos = arredondar(
        pago + pendente
    );

    const saldoAtual = arredondar(
        recebido - pago
    );

    const resultado = arredondar(
        recebido +
        previstoValido -
        pago -
        pendente
    );

    const resultadoTotal = arredondar(
        rendaTotal - totalGastos
    );

    return {

        inicio,
        fim,

        recebidas,
        previstas,
        previstasValidas,
        rendasAtrasadas,
        pagos,
        pendentes,
        atrasadasAnteriores,
        registrosInvalidos,

        recebido,
        previsto,
        previstoValido,
        rendaAtrasada,

        pago,
        pendente,

        rendaTotal,
        totalGastos,

        saldoAtual,
        resultado,
        resultadoTotal,

        quantidade:
            recebidas.length +
            previstas.length +
            pagos.length +
            pendentes.length

    };

}

// =====================================
// ATUALIZAR INDICADORES
// =====================================

function atualizarIndicadores(dados) {

    texto(
        "diagnostico-renda",
        moeda(dados.recebido)
    );

    texto(
        "diagnostico-renda-prevista",
        moeda(dados.previsto)
    );

    texto(
        "diagnostico-pago",
        moeda(dados.pago)
    );

    texto(
        "diagnostico-pendente",
        moeda(dados.pendente)
    );

    texto(
        "diagnostico-saldo-atual",
        moeda(dados.saldoAtual)
    );

    texto(
        "diagnostico-resultado-valor",
        moeda(dados.resultado)
    );

    texto(
        "diagnostico-periodo",
        `${dataBR(dados.inicio)} até ${dataBR(dados.fim)}`
    );

    const saldo = $("diagnostico-saldo-atual");
    const resultado = $("diagnostico-resultado-valor");

    if (saldo) {
        saldo.style.color =
            dados.saldoAtual < 0
                ? "#b42318"
                : dados.saldoAtual === 0
                    ? "#92620a"
                    : "#147d52";
    }

    if (resultado) {
        resultado.style.color =
            dados.resultado < 0
                ? "#b42318"
                : dados.resultado === 0
                    ? "#92620a"
                    : "#147d52";
    }

    const titulo = $("titulo-raiox");

    if (titulo) {

        titulo.textContent =
            dados.inicio === primeiroDiaMes &&
            dados.fim === ultimoDiaMes
                ? "O retrato do seu mês"
                : "O retrato do período";

    }

    const nota = document.querySelector(
        ".diagnostico-nota"
    );

    if (nota) {

        nota.textContent =
            "O saldo registrado considera os valores " +
            "marcados como recebidos e pagos no período. " +
            "A projeção considera os recebimentos previstos " +
            "dentro do prazo. Saldos anteriores e contas " +
            "de outros períodos não estão incluídos.";

    }

    function atualizarCard(id, titulo, descricao) {

        const elemento = $(id);

        if (!elemento) return;

        const card = elemento.parentElement;
        const dt = card.querySelector("dt");
        const p = card.querySelector("p");

        if (dt) dt.textContent = titulo;
        if (p) p.textContent = descricao;

    }

    atualizarCard(
        "diagnostico-renda-prevista",
        "Dinheiro esperado",
        "Recebimentos previstos no período."
    );

    atualizarCard(
        "diagnostico-pendente",
        "Contas a pagar",
        "Compromissos pendentes do período."
    );

    atualizarCard(
        "diagnostico-saldo-atual",
        "Saldo registrado",
        "Dinheiro recebido menos despesas pagas."
    );

    atualizarCard(
        "diagnostico-resultado-valor",
        "Resultado projetado",
        "Estimativa considerando as previsões dentro do prazo."
    );

}

// =====================================
// INTERPRETAR RESULTADO FINANCEIRO
// =====================================

function atualizarResultado(dados, analise) {

    const vazio = $("diagnostico-resultado-vazio");
    const conteudo = $("diagnostico-resultado-texto");

    if (!vazio || !conteudo) return;

    vazio.hidden = dados.quantidade > 0;
    conteudo.hidden = dados.quantidade === 0;

    if (!dados.quantidade) return;

    let mensagem =

        `Você registrou ${moeda(dados.recebido)} ` +
        `em recebimentos e ${moeda(dados.previsto)} ` +
        `em dinheiro esperado. ` +

        `As despesas pagas somam ${moeda(dados.pago)} ` +
        `e existem ${moeda(dados.pendente)} ` +
        `em contas a pagar. `;

    conteudo.style.color = "";

    // ORÇAMENTO INSUFICIENTE

    if (dados.resultado < 0) {

        mensagem +=

            `Mesmo considerando os recebimentos previstos ` +
            `dentro do prazo, podem faltar ` +
            `${moeda(Math.abs(dados.resultado))}. ` +

            `Vale revisar seus compromissos.`;

        conteudo.style.color = "#b42318";

    // DEPENDÊNCIA DE RECEBIMENTOS FUTUROS

    } else if (
        dados.saldoAtual < 0 ||
        analise?.apertoProjetado ||
        analise?.apertoRegistrado
    ) {

        if (dados.saldoAtual < 0) {

            mensagem +=

                `Seus gastos pagos ultrapassam o ` +
                `dinheiro recebido em ` +
                `${moeda(Math.abs(dados.saldoAtual))}. `;

        }

        if (analise?.apertoProjetado) {

            mensagem +=

                `Em ${dataBR(analise.apertoProjetado.dia)}, ` +
                `a projeção indica uma possível falta de ` +
                `${moeda(analise.apertoProjetado.valor)}. `;

        } else if (
            analise?.apertoRegistrado &&
            dados.saldoAtual >= 0
        ) {

            mensagem +=

                `Em ${dataBR(analise.apertoRegistrado.dia)}, ` +
                `os gastos acumulados ultrapassaram os ` +
                `recebimentos registrados. `;

        }

        mensagem +=

            `Se os recebimentos previstos se confirmarem, ` +
            `o resultado projetado poderá ser de ` +
            `${moeda(dados.resultado)}. ` +

            `Tenha atenção às datas dos pagamentos.`;

        conteudo.style.color = "#92620a";

    // ORÇAMENTO SEM SOBRA

    } else if (dados.resultado === 0) {

        mensagem +=

            "Se todas as previsões dentro do prazo " +
            "se confirmarem, não haverá sobra " +
            "no orçamento registrado.";

        conteudo.style.color = "#92620a";

    // ORÇAMENTO POSITIVO

    } else {

        mensagem +=

            `Se as previsões se confirmarem, ` +
            `poderão sobrar ${moeda(dados.resultado)} ` +
            `ao final do período.`;

    }

    if (dados.rendaAtrasada > 0) {

        mensagem +=

            ` Existem ${moeda(dados.rendaAtrasada)} ` +
            `em recebimentos atrasados que não foram ` +
            `considerados na projeção.`;

    }

    mensagem +=

        " O cálculo não inclui saldo anterior ao período.";

    conteudo.textContent = mensagem;

}

// =====================================
// LINHA DO TEMPO FINANCEIRA
// =====================================

function atualizarLinhaTempo(dados) {

    const lista = $("linha-tempo-movimentacoes");
    const vazio = $("tempo-sem-dados");

    if (!lista || !vazio) return null;

    const movimentacoes = [];

    // ORGANIZAR MOVIMENTAÇÕES

    function incluir(
        registros,
        obterData,
        tipo,
        entrada,
        confirmado
    ) {

        for (const registro of registros) {

            const data = obterData(registro).slice(0, 10);

            const atrasado =
                !confirmado && data < dataHoje;

            const dia =
                atrasado &&
                !entrada &&
                dataHoje <= dados.fim
                    ? dataHoje
                    : data;

            movimentacoes.push({

                data,
                dia,

                descricao: registro.descricao,
                valor: centavos(registro),

                tipo,
                entrada,
                confirmado,
                atrasado

            });

        }

    }

    incluir(
        dados.recebidas,
        dataRenda,
        "Renda recebida",
        true,
        true
    );

    incluir(
        dados.previstas,
        dataRenda,
        "Renda prevista",
        true,
        false
    );

    incluir(
        dados.pagos,
        dataGasto,
        "Gasto pago",
        false,
        true
    );

    incluir(
        dados.pendentes,
        dataGasto,
        "Conta pendente",
        false,
        false
    );

    // ORDENAR POR DATA

    movimentacoes.sort((a, b) =>
        a.dia.localeCompare(b.dia)
    );

    lista.replaceChildren();

    lista.hidden = movimentacoes.length === 0;
    vazio.hidden = movimentacoes.length > 0;

    // AGRUPAR MOVIMENTAÇÕES DO MESMO DIA

    const dias = new Map();

    for (const mov of movimentacoes) {

        if (!dias.has(mov.dia)) {
            dias.set(mov.dia, []);
        }

        dias.get(mov.dia).push(mov);

    }

    // SALDOS ACUMULADOS EM CENTAVOS

    let saldoRegistrado = 0;
    let saldoProjetado = 0;

    let totalRecebido = 0;
    let totalPago = 0;

    let apertoRegistrado = null;
    let apertoProjetado = null;

    // =================================
    // ANALISAR CADA DIA
    // =================================

    for (const [dia, itens] of dias) {

        const futuro = dia >= dataHoje;

        // CALCULAR AS MOVIMENTAÇÕES DO DIA

        for (const mov of itens) {

            const valor = mov.entrada
                ? mov.valor
                : -mov.valor;

            if (mov.confirmado) {

                saldoRegistrado += valor;
                saldoProjetado += valor;

                if (mov.entrada) {

                    totalRecebido += mov.valor;

                } else {

                    totalPago += mov.valor;

                }

                continue;

            }

            // Não considerar rendas atrasadas
            // como dinheiro garantido.

            if (mov.entrada && mov.atrasado) {
                continue;
            }

            if (!mov.entrada) {

                saldoProjetado -= mov.valor;

            } else if (futuro) {

                saldoProjetado += mov.valor;

            }

        }

        // IDENTIFICAR APERTO REGISTRADO

        if (
            saldoRegistrado < 0 &&
            !apertoRegistrado
        ) {

            apertoRegistrado = {

                dia,

                valor:
                    Math.abs(saldoRegistrado) / 100,

                recebido:
                    totalRecebido / 100,

                pago:
                    totalPago / 100

            };

        }

        // IDENTIFICAR APERTO PROJETADO

        if (
            futuro &&
            saldoProjetado < 0 &&
            !apertoProjetado
        ) {

            apertoProjetado = {

                dia,

                valor:
                    Math.abs(saldoProjetado) / 100

            };

        }

        // =================================
        // CARDS DAS MOVIMENTAÇÕES
        // =================================

        for (const mov of itens) {

            const item = document.createElement("li");

            // RECEBIMENTO ATRASADO

            if (mov.entrada && mov.atrasado) {

                item.className = "tempo-pendente";

            // RECEBIMENTOS NORMAIS

            } else if (mov.entrada) {

                item.className = "tempo-entrada";

            // GASTOS PAGOS

            } else if (mov.confirmado) {

                item.className = "tempo-saida";

            // CONTAS PENDENTES

            } else {

                item.className = "tempo-pendente";

            }

            const titulo = criarElemento(
                "strong",
                `${dataBR(mov.data)} — ${mov.tipo}`
            );

            const detalhe = criarElemento(
                "p",
                `${mov.descricao}: ${moeda(mov.valor / 100)}`
            );

            item.append(titulo, detalhe);

            // RECEBIMENTO ATRASADO

            if (mov.entrada && mov.atrasado) {

                item.appendChild(

                    criarElemento(
                        "p",
                        "Recebimento atrasado. " +
                        "Não considerado na projeção."
                    )

                );

            }

            // CONTA ATRASADA

            if (!mov.entrada && mov.atrasado) {

                item.appendChild(

                    criarElemento(
                        "p",
                        "Conta vencida, ainda não paga."
                    )

                );

            }

            // Não repetimos os alertas de saldo
            // nos gastos individuais.

            lista.appendChild(item);

        }

        // =================================
        // RESUMO FINANCEIRO DO DIA
        // =================================

        const resumo = document.createElement("li");

        const saldoNegativo =
            saldoRegistrado < 0;

        const projecaoNegativa =
            futuro && saldoProjetado < 0;

        const dependeDeRenda =
            futuro &&
            saldoRegistrado < 0 &&
            saldoProjetado >= 0;

        const saldoZerado =
            saldoRegistrado === 0;

        // DEFINIR COR DO RESUMO

        if (projecaoNegativa) {

            resumo.className = "tempo-aperto";

        } else if (dependeDeRenda) {

            resumo.className = "tempo-pendente";

            resumo.style.borderLeftColor = "#92620a";

        } else if (saldoNegativo) {

            resumo.className = "tempo-aperto";

        } else if (saldoZerado) {

            resumo.className = "tempo-pendente";

        } else {

            resumo.className = "tempo-entrada";

        }

        const tituloResumo = criarElemento(
            "strong",
            `${dataBR(dia)} — Resumo financeiro`
        );

        const recebimentos = criarElemento(
            "p",
            `Recebimentos acumulados: ${moeda(totalRecebido / 100)}`
        );

        const despesas = criarElemento(
            "p",
            `Gastos pagos acumulados: ${moeda(totalPago / 100)}`
        );

        const realizado = criarElemento(
            "p",
            `Saldo registrado: ${moeda(saldoRegistrado / 100)}`
        );

        realizado.style.fontWeight = "700";

        realizado.style.color =
            saldoNegativo
                ? "#b42318"
                : saldoZerado
                    ? "#92620a"
                    : "#147d52";

        resumo.append(
            tituloResumo,
            recebimentos,
            despesas,
            realizado
        );

        // SALDO PROJETADO

        if (futuro) {

            const projetado = criarElemento(
                "p",
                `Saldo projetado: ${moeda(saldoProjetado / 100)}`
            );

            projetado.style.fontWeight = "700";

            projetado.style.color =
                saldoProjetado < 0
                    ? "#b42318"
                    : saldoProjetado === 0
                        ? "#92620a"
                        : "#147d52";

            resumo.appendChild(projetado);

        }

        // =================================
        // ALERTAS DO DIA
        // =================================

        if (saldoNegativo) {

            const alerta = criarElemento(

                "p",

                `Até esta data, os gastos pagos ` +
                `ultrapassaram os recebimentos acumulados ` +
                `em ${moeda(Math.abs(saldoRegistrado) / 100)}.`

            );

            alerta.style.color = "#b42318";

            resumo.appendChild(alerta);

        }

        // POSSÍVEL FALTA DE DINHEIRO

        if (
            projecaoNegativa &&
            (
                !saldoNegativo ||
                saldoProjetado !== saldoRegistrado
            )
        ) {

            const alerta = criarElemento(

                "p",

                `Considerando os recebimentos e ` +
                `compromissos previstos até esta data, ` +
                `podem faltar ` +
                `${moeda(Math.abs(saldoProjetado) / 100)}.`

            );

            alerta.style.color = "#b42318";

            resumo.appendChild(alerta);

        }

        // DEPENDÊNCIA DE RECEBIMENTOS

        if (dependeDeRenda) {

            const alerta = criarElemento(

                "p",

                "Os recebimentos previstos podem " +
                "recuperar seu saldo, mas ainda " +
                "precisam ser confirmados."

            );

            alerta.style.color = "#92620a";
            alerta.style.fontWeight = "700";

            resumo.appendChild(alerta);

        } else if (
            saldoZerado &&
            !projecaoNegativa
        ) {

            const alerta = criarElemento(

                "p",

                "Você utilizou todo o saldo registrado. " +
                "Tenha atenção aos próximos gastos."

            );

            alerta.style.color = "#92620a";

            resumo.appendChild(alerta);

        } else if (
            !saldoNegativo &&
            !projecaoNegativa
        ) {

            resumo.appendChild(

                criarElemento(
                    "p",
                    "Dentro do saldo registrado até esta data."
                )

            );

        }

        resumo.appendChild(

            criarElemento(
                "p",
                "Sem considerar saldo anterior ao período."
            )

        );

        lista.appendChild(resumo);

    }

    return {
        apertoRegistrado,
        apertoProjetado
    };

}

// =====================================
// AGRUPAR GASTOS POR CATEGORIA
// =====================================

function agruparGastos(registros) {

    const valores = new Map();

    for (const gasto of registros) {

        const categoria =
            gasto.categoria || "outros";

        const anterior =
            valores.get(categoria) || 0;

        valores.set(
            categoria,
            anterior + centavos(gasto)
        );

    }

    return [...valores.entries()].sort(
        (a, b) => b[1] - a[1]
    );

}

// =====================================
// DIAGNÓSTICO PERSONALIZADO
// =====================================

function atualizarFatores(dados, analise) {

    const exemplos =
        $("diagnostico-fatores-exemplos");

    const reais =
        $("diagnostico-fatores-reais");

    const lista =
        $("diagnostico-fatores-lista");

    if (!exemplos || !reais || !lista) return;

    const fatores = [];

    const rankingPagos = agruparGastos(
        dados.pagos
    );

    const ranking = agruparGastos([
        ...dados.pagos,
        ...dados.pendentes
    ]);

    // MAIOR CATEGORIA DE GASTO

    if (ranking.length && dados.totalGastos > 0) {

        const maiorValor = ranking[0][1];

        const nomes = ranking
            .filter(item => item[1] === maiorValor)
            .map(item => categorias[item[0]] || item[0])
            .join(" e ");

        const porcentagem =
            maiorValor / 100 /
            dados.totalGastos * 100;

        fatores.push({

            titulo: "Maior despesa: " + nomes,

            descricao:

                `${moeda(maiorValor / 100)} ` +
                `por categoria, representando ` +
                `${percentual(porcentagem)} ` +
                `dos gastos pagos e pendentes.`,

            tipo: "normal"

        });

    }

    // SALDO RECEBIDO ULTRAPASSADO

    if (analise?.apertoRegistrado) {

        const aperto = analise.apertoRegistrado;

        fatores.push({

            titulo: "Saldo recebido ultrapassado",

            descricao:

                `Em ${dataBR(aperto.dia)}, ` +

                `os recebimentos acumulados somavam ` +
                `${moeda(aperto.recebido)}, enquanto ` +

                `os gastos pagos chegavam a ` +
                `${moeda(aperto.pago)}. ` +

                `A diferença negativa foi de ` +
                `${moeda(aperto.valor)}.`,

            tipo: "erro"

        });

    }

    // APERTO PROJETADO

    if (analise?.apertoProjetado) {

        const aperto = analise.apertoProjetado;

        const registrado = analise.apertoRegistrado;

        // Evitar repetir o mesmo diagnóstico.

        const mesmoAperto =
            registrado &&
            registrado.dia === aperto.dia &&
            registrado.valor === aperto.valor;

        if (!mesmoAperto) {

            fatores.push({

                titulo: "Atenção aos vencimentos",

                descricao:

                    `Em ${dataBR(aperto.dia)}, ` +
                    `a projeção indica uma possível ` +
                    `falta de ${moeda(aperto.valor)}. ` +

                    `Confira as datas dos pagamentos ` +
                    `e recebimentos.`,

                tipo: "erro"

            });

        }

    }

    // ORÇAMENTO TOTAL ULTRAPASSADO

    if (dados.resultadoTotal < 0) {

        fatores.push({

            titulo: "Orçamento ultrapassado",

            descricao:

                `As despesas ultrapassam toda a ` +
                `renda registrada no período em ` +

                `${moeda(Math.abs(dados.resultadoTotal))}. ` +

                `Mesmo considerando os recebimentos ` +
                `previstos, vale revisar os compromissos.`,

            tipo: "erro"

        });

    // DEPENDÊNCIA DOS RECEBIMENTOS

    } else if (
        dados.saldoAtual < 0 &&
        dados.resultado >= 0
    ) {

        fatores.push({

            titulo: "Dependência dos próximos recebimentos",

            descricao:

                `Seu saldo registrado está negativo em ` +

                `${moeda(Math.abs(dados.saldoAtual))}. ` +

                `Se os recebimentos previstos se ` +
                `confirmarem, o resultado poderá ser de ` +

                `${moeda(dados.resultado)}. ` +

                `Não trate dinheiro esperado como ` +
                `dinheiro disponível.`,

            tipo: "atencao"

        });

    } else if (dados.resultado < 0) {

        fatores.push({

            titulo: "Orçamento pressionado",

            descricao:

                `A projeção sem recebimentos atrasados ` +
                `indica uma diferença negativa de ` +

                `${moeda(Math.abs(dados.resultado))}.`,

            tipo: "erro"

        });

    }

    // PORCENTAGENS DE CADA CATEGORIA

    for (const [categoria, valor] of ranking) {

        const quantia = valor / 100;

        const porcentagemGastos =
            dados.totalGastos > 0
                ? quantia / dados.totalGastos * 100
                : 0;

        let tipo = "normal";

        let descricao =

            `${moeda(quantia)} representa ` +
            `${percentual(porcentagemGastos)} ` +
            `dos gastos registrados. `;

        if (dados.rendaTotal > 0) {

            const porcentagemRenda =
                quantia / dados.rendaTotal * 100;

            descricao +=

                `Essa categoria compromete ` +
                `${percentual(porcentagemRenda)} ` +

                `da renda registrada, considerando ` +
                `recebimentos confirmados e previstos. `;

            const regra =
                orientacoes[categoria] ||
                orientacoes.outros;

            if (porcentagemRenda >= regra.limite) {

                descricao += regra.mensagem;

                tipo = "atencao";

            }

            if (porcentagemRenda > 100) {

                tipo = "erro";

            }

        } else {

            descricao +=

                "Cadastre seus recebimentos para " +
                "identificar quanto da sua renda " +
                "está comprometida.";

        }

        fatores.push({

            titulo:
                categorias[categoria] || categoria,

            descricao,
            tipo

        });

    }

    // MAIOR GASTO PAGO, SE FOR DIFERENTE

    if (
        rankingPagos.length &&
        ranking.length &&
        dados.pago > 0
    ) {

        const maiorPago = rankingPagos[0][1];

        const maioresPagos = rankingPagos
            .filter(item => item[1] === maiorPago)
            .map(item => item[0]);

        const maioresTotais = ranking
            .filter(item => item[1] === ranking[0][1])
            .map(item => item[0]);

        const iguais =

            maioresPagos.length === maioresTotais.length &&

            maioresPagos.every(categoria =>
                maioresTotais.includes(categoria)
            );

        if (!iguais) {

            const nomes = maioresPagos
                .map(categoria =>
                    categorias[categoria] || categoria
                )
                .join(" e ");

            fatores.push({

                titulo: "Maior gasto já pago: " + nomes,

                descricao:

                    `${moeda(maiorPago / 100)} ` +
                    `por categoria, representando ` +

                    `${percentual(
                        maiorPago / 100 /
                        dados.pago * 100
                    )} dos gastos pagos.`,

                tipo: "normal"

            });

        }

    }

    // CONTAS PENDENTES

    if (dados.pendente > 0) {

        fatores.push({

            titulo: "Contas pendentes",

            descricao:

                `Você possui ${moeda(dados.pendente)} ` +
                `em compromissos ainda não pagos ` +
                `no período selecionado.`,

            tipo: "atencao"

        });

    }

    // RECEBIMENTOS ATRASADOS

    if (dados.rendaAtrasada > 0) {

        fatores.push({

            titulo: "Recebimentos atrasados",

            descricao:

                `Existem ${moeda(dados.rendaAtrasada)} ` +

                `em recebimentos ainda não confirmados. ` +

                `Eles não foram incluídos ` +
                `no resultado projetado.`,

            tipo: "atencao"

        });

    }

    // CONTAS VENCIDAS ANTERIORES

    if (dados.atrasadasAnteriores.length > 0) {

        fatores.push({

            titulo: "Contas vencidas anteriores",

            descricao:

                `Existem ` +

                `${moeda(somar(dados.atrasadasAnteriores))} ` +

                `em contas vencidas antes do período ` +
                `selecionado. Esses compromissos não ` +
                `estão incluídos nos totais exibidos.`,

            tipo: "atencao"

        });

    }

    // RENDA VARIÁVEL

    const possuiRendaVariavel = [
        ...dados.recebidas,
        ...dados.previstas
    ].some(renda => renda.tipo === "variavel");

    if (possuiRendaVariavel) {

        fatores.push({

            titulo: "Renda variável",

            descricao:

                "Seus recebimentos podem mudar. " +
                "Considere essa possibilidade ao " +
                "planejar suas próximas despesas.",

            tipo: "normal"

        });

    }

    // DATAS FUTURAS CONFIRMADAS

    if (dados.registrosInvalidos.length > 0) {

        fatores.push({

            titulo: "Confira as datas dos registros",

            descricao:

                `Existem ${dados.registrosInvalidos.length} ` +

                `movimentações confirmadas com datas futuras. ` +

                `Elas foram consideradas conforme o status ` +
                `cadastrado. Confira se essas movimentações ` +
                `já ocorreram.`,

            tipo: "atencao"

        });

    }

    // EXIBIR OS CARDS

    lista.replaceChildren();

    fatores.forEach((fator, indice) => {

        const artigo = document.createElement("article");

        artigo.className = "fator";

        const numero = criarElemento(
            "span",
            String(indice + 1).padStart(2, "0"),
            "fator-numero"
        );

        const titulo = criarElemento(
            "h3",
            fator.titulo
        );

        const descricao = criarElemento(
            "p",
            fator.descricao
        );

        if (fator.tipo === "erro") {

            titulo.style.color = "#b42318";
            numero.style.color = "#b42318";

        } else if (fator.tipo === "atencao") {

            titulo.style.color = "#92620a";
            numero.style.color = "#92620a";

        }

        artigo.append(
            numero,
            titulo,
            descricao
        );

        lista.appendChild(artigo);

    });

    exemplos.hidden = fatores.length > 0;
    reais.hidden = fatores.length === 0;

}

// =====================================
// APLICAR FILTRO DE DATAS
// =====================================

function aplicarFiltro() {

    const inicio =
        $("diagnostico-data-inicio")?.value ||
        primeiroDiaMes;

    const fim =
        $("diagnostico-data-fim")?.value ||
        ultimoDiaMes;

    if (inicio > fim) {

        texto(
            "diagnostico-filtro-mensagem",
            "A data inicial não pode ser maior que a data final."
        );

        return;

    }

    texto("diagnostico-filtro-mensagem", "");

    const dados = calcular(
        rendas,
        gastos,
        inicio,
        fim
    );

    atualizarIndicadores(dados);

    const analise = atualizarLinhaTempo(dados);

    atualizarResultado(dados, analise);

    atualizarFatores(dados, analise);

}

// =====================================
// EXIBIR ERROS SEM ALERT NATIVO
// =====================================

function mostrarErro(mensagem) {

    const secao = document.querySelector(
        ".diagnostico-raiox"
    );

    if (!secao) {

        console.error(mensagem);

        return;

    }

    let aviso = $("diagnostico-erro");

    if (!aviso) {

        aviso = document.createElement("div");

        aviso.id = "diagnostico-erro";

        aviso.setAttribute("role", "alert");

        aviso.style.cssText = `
            padding: 18px;
            margin: 15px 0;
            background: #fde8e7;
            border: 1px solid #b42318;
            border-radius: 12px;
            color: #b42318;
        `;

        secao.prepend(aviso);

    }

    aviso.textContent = mensagem;

}

// =====================================
// BUSCAR DADOS NO SUPABASE
// =====================================

async function carregarDiagnostico() {

    try {

        const {
            data: usuarioData,
            error: erroAuth
        } = await supabase.auth.getUser();

        if (erroAuth || !usuarioData?.user) {

            throw new Error(
                "Usuário não autenticado."
            );

        }

        const user_id = usuarioData.user.id;

        const [
            respostaRendas,
            respostaGastos
        ] = await Promise.all([

            supabase
                .from("rendas")
                .select("*")
                .eq("user_id", user_id),

            supabase
                .from("gastos")
                .select("*")
                .eq("user_id", user_id)

        ]);

        if (respostaRendas.error) {
            throw respostaRendas.error;
        }

        if (respostaGastos.error) {
            throw respostaGastos.error;
        }

        rendas = respostaRendas.data || [];
        gastos = respostaGastos.data || [];

        $("diagnostico-erro")?.remove();

        criarFiltro();

        aplicarFiltro();

    } catch (erro) {

        console.error(
            "Erro no diagnóstico financeiro:",
            erro
        );

        mostrarErro(

            "Não foi possível carregar o diagnóstico " +
            "financeiro. Atualize a página e tente novamente."

        );

    }

}

// =====================================
// INICIALIZAÇÃO
// =====================================

carregarDiagnostico();