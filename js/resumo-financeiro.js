import { supabase } from "./supabase.js";
import { avisarB6, confirmarB6, perguntarB6 } from "./modais.js";

// ==========================================
// 1. CONFIGURAÇÕES E FUNÇÕES AUXILIARES
// ==========================================

const $ = id => document.getElementById(id);

const moeda = valor => Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
});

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

const cores = {
    alimentacao: "#d78768",
    moradia: "#598e7b",
    transporte: "#729bc5",
    saude: "#9e86bd",
    educacao: "#4757a8",
    lazer: "#d79b35",
    dividas: "#b45462",
    outros: "#c6a765"
};

let rendas = [];
let gastos = [];
let usuarioId = null;
let carregando = false;
let pronto = false;
let erroRecorrencia = false;


// DATA ATUAL

function hojeISO() {

    const d = new Date();

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

}

const dia = data => String(data || "").slice(0, 10);

const dataBR = data =>
    dia(data).split("-").reverse().join("/");

const dataRenda = r =>
    dia(r.data_recebimento || r.data);

const dataGasto = g =>
    dia(g.data_pagamento || g.data);


// SOMAR VALORES

const somar = lista => lista.reduce(

    (total, item) =>
        total + Math.round(Number(item.valor || 0) * 100),

    0

) / 100;

const arredondar = valor =>
    Math.round(valor * 100) / 100;


// ATUALIZAR TEXTOS

function texto(id, valor) {

    $(id).textContent = valor;

}


// MENSAGENS

function mensagem(id, valor, erro = false) {

    const el = $(id);

    el.textContent = valor;
    el.hidden = !valor;
    el.style.color = erro ? "#a33327" : "#236347";

}


// IDENTIFICAR MÊS

function nomeMes(data) {

    return data.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
    });

}

function chaveMes(data) {

    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;

}


// ==========================================
// 2. SITUAÇÃO DOS RECEBIMENTOS
// ==========================================

const campoDataRenda = $("rf-renda-data");

const campoSituacao = $("rf-campo-situacao");

const situacao = $("rf-renda-situacao");


function verificarDataRenda() {

    const futura = campoDataRenda.value > hojeISO();

    campoSituacao.hidden = !futura;

    situacao.value = futura
        ? "previsto"
        : "recebido";

    const opcao = situacao.querySelector(
        'option[value="recebido"]'
    );

    if (opcao) {
        opcao.disabled = futura;
    }

}


campoDataRenda.addEventListener(
    "change",
    verificarDataRenda
);

$("rf-form-renda").addEventListener("reset", () => {

    requestAnimationFrame(verificarDataRenda);

});

verificarDataRenda();


// ==========================================
// 3. FILTRAR RECEBIMENTOS E GASTOS REAIS
// ==========================================

function rendasDoMes(mes) {

    return rendas.filter(r =>

        r.status === "recebido" &&

        dataRenda(r).startsWith(mes) &&

        dataRenda(r) <= hojeISO()

    );

}


function gastosDoMes(mes) {

    return gastos.filter(g =>

        g.status === "pago" &&

        dataGasto(g).startsWith(mes) &&

        dataGasto(g) <= hojeISO()

    );

}


// BALANÇO DO MÊS

function atualizarBalanco(mes) {

    const entradas = somar(rendasDoMes(mes));

    const saidas = somar(gastosDoMes(mes));

    const saldo = arredondar(entradas - saidas);


    texto("rf-total-renda", moeda(entradas));

    texto("rf-total-gastos", moeda(saidas));

    texto("rf-saldo-mes", moeda(saldo));


    texto(
        "rf-estado-renda",

        entradas
            ? "Recebimentos confirmados neste mês."
            : "Nenhum recebimento registrado neste mês."
    );


    texto(
        "rf-estado-gastos",

        saidas
            ? "Despesas pagas neste mês."
            : "Nenhuma despesa paga neste mês."
    );


    texto(
        "rf-estado-saldo",

        saldo > 0
            ? "Seu balanço do mês está positivo."

            : saldo < 0
                ? "Seus gastos ultrapassaram suas entradas."

                : "Suas entradas e saídas estão equilibradas."
    );


    return { entradas, saidas, saldo };

}


// ==========================================
// 4. ATÉ O PRÓXIMO PAGAMENTO
// ==========================================

const aviso = $("rf-planejamento-estado");


// EXIBIR ORIENTAÇÕES FINANCEIRAS

aviso.style.setProperty(
    "display",
    "block",
    "important"
);

texto(
    "rf-planejamento-estado",
    "Carregando seus recebimentos e contas..."
);


// ATUALIZAR LEGENDAS DO PLANEJAMENTO

const legendas = document.querySelectorAll(
    "#rf-planejamento .b6-plano-indicadores small"
);

legendas[1].textContent =
    "Inclui contas atrasadas e as que vencem no dia do pagamento.";

legendas[2].textContent =
    "Saldo do mês menos as contas pendentes até essa data.";


// CALCULAR PRÓXIMO PAGAMENTO

function calcularPlanejamento(
    saldo,
    hoje,
    listaRendas,
    listaGastos
) {

    const proximas = listaRendas.filter(r =>

        r.status === "previsto" &&

        dia(r.data) &&

        dia(r.data) >= hoje

    ).sort((a, b) =>

        dia(a.data).localeCompare(dia(b.data))

    );


    const data = proximas.length
        ? dia(proximas[0].data)
        : null;


    // RECEBIMENTOS ATRASADOS

    const atrasadas = listaRendas.filter(r =>

        r.status === "previsto" &&

        dia(r.data) &&

        dia(r.data) < hoje

    );


    if (!data) {

        return { data, atrasadas };

    }


    // SOMAR RECEBIMENTOS DA MESMA DATA

    const valor = somar(

        proximas.filter(r =>
            dia(r.data) === data
        )

    );


    // CONTAS PENDENTES ATÉ O PAGAMENTO

    const contas = somar(

        listaGastos.filter(g =>

            g.status === "previsto" &&

            dia(g.data) &&

            dia(g.data) <= data

        )

    );


    return {

        data,

        valor,

        contas,

        saldo: arredondar(saldo - contas),

        atrasadas

    };

}


// ATUALIZAR INDICADORES DO PLANEJAMENTO

function atualizarPlanejamento(saldo) {

    const p = calcularPlanejamento(

        saldo,

        hojeISO(),

        rendas,

        gastos

    );


    const atraso = p.atrasadas.length

        ? " Há recebimentos atrasados: confira suas previsões na Minha Renda."

        : "";


    const base =
        " Estimativa baseada no saldo registrado deste mês, sem saldos anteriores ou reservas de metas.";


    // PRÓXIMO RECEBIMENTO

    texto(

        "rf-proxima-renda-data",

        p.data
            ? dataBR(p.data)
            : "Sem previsão"

    );


    texto(

        "rf-proxima-renda-valor",

        p.data

            ? moeda(p.valor) + " previstos"

            : "Cadastre um recebimento previsto."

    );


    // QUANDO NÃO EXISTEM PREVISÕES
    // OU AS RECORRÊNCIAS NÃO FORAM ATUALIZADAS

    if (!p.data || erroRecorrencia) {

        texto("rf-contas-ate-renda", "—");

        texto("rf-saldo-ate-renda", "—");


        texto(

            "rf-planejamento-estado",

            (
                erroRecorrencia

                    ? "Não foi possível atualizar as contas recorrentes. Confira seus vencimentos e recarregue a página."

                    : "Registre a data do seu próximo recebimento para calcular as contas até lá."

            ) + atraso

        );

        return;

    }


    // CONTAS E SALDO PROJETADO

    texto(

        "rf-contas-ate-renda",

        moeda(p.contas)

    );


    texto(

        "rf-saldo-ate-renda",

        moeda(p.saldo)

    );


    // ORIENTAÇÃO FINANCEIRA

    const orientacao = p.saldo < 0

        ? `As contas previstas superam o saldo do mês em ${moeda(Math.abs(p.saldo))}. Confira as datas e os valores antes de assumir novos compromissos.`

        : p.saldo === 0

            ? "O saldo do mês cobre exatamente as contas registradas até o próximo pagamento."

            : `Após as contas registradas, a estimativa é de ${moeda(p.saldo)} antes do próximo pagamento.`;


    texto(

        "rf-planejamento-estado",

        orientacao + atraso + base

    );

}


// ==========================================
// 5. GRÁFICO DE GASTOS POR CATEGORIA
// ==========================================

function atualizarCategorias(mes) {

    const despesas = gastosDoMes(mes);

    const total = somar(despesas);

    const lista = $("rf-lista-categorias");

    const grafico = $("rf-grafico-real");


    lista.replaceChildren();

    grafico.replaceChildren();


    $("rf-categorias-dados").hidden = total <= 0;

    $("rf-categorias-vazio").hidden = total > 0;

    $("rf-grafico-vazio").hidden = total > 0;

    grafico.hidden = total <= 0;


    if (total <= 0) return;


    // AGRUPAR GASTOS POR CATEGORIA

    const grupos = new Map();


    for (const g of despesas) {

        const c = g.categoria || "outros";

        grupos.set(

            c,

            (grupos.get(c) || 0) + Number(g.valor)

        );

    }


    let inicio = 0;

    const fatias = [];


    [...grupos]

        .sort((a, b) => b[1] - a[1])

        .forEach(([c, v]) => {

            const cor = cores[c] || cores.outros;

            const percentual = v / total * 100;


            // LEGENDA

            const item = document.createElement("li");

            const marcador = document.createElement("span");


            marcador.style.cssText = `
                display: inline-block;
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background: ${cor};
                margin-right: 8px;
            `;


            marcador.setAttribute(
                "aria-hidden",
                "true"
            );


            item.append(

                marcador,

                `${categorias[c] || c}: ${moeda(v)} (${percentual.toFixed(1)}%)`

            );


            lista.append(item);


            // FATIA DO GRÁFICO

            fatias.push(

                `${cor} ${inicio}% ${inicio + percentual}%`

            );


            inicio += percentual;

        });


    // CONSTRUIR GRÁFICO

    const anel = document.createElement("div");


    anel.style.cssText = `
        width: 190px;
        height: 190px;
        max-width: 100%;
        border-radius: 50%;
        margin: auto;
    `;


    anel.style.background =
        `conic-gradient(${fatias.join(", ")})`;


    anel.setAttribute(
        "aria-hidden",
        "true"
    );


    grafico.append(anel);

}


// ==========================================
// 6. CONTAS, COMPARAÇÃO E ANÁLISE DO MÊS
// ==========================================

function atualizarContas() {

    const contas = gastos

        .filter(g =>

            g.status === "previsto" &&

            dia(g.data)

        )

        .sort((a, b) =>

            dia(a.data).localeCompare(dia(b.data))

        )

        .slice(0, 5);


    const lista = $("rf-contas-lista");

    lista.replaceChildren();


    for (const c of contas) {

        const li = document.createElement("li");

        li.textContent =

            `${c.descricao} — ${moeda(c.valor)} — ${dataBR(c.data)}${

                dia(c.data) < hojeISO()
                    ? " (atrasada)"
                    : ""

            }`;


        lista.append(li);

    }


    lista.hidden = !contas.length;

    $("rf-contas-vazio").hidden = !!contas.length;

}


// COMPARAÇÃO ENTRE MESES

function atualizarComparacao(agora, balanco) {

    const anterior = new Date(

        agora.getFullYear(),

        agora.getMonth() - 1,

        1

    );


    const mes = chaveMes(anterior);


    texto(

        "rf-mes-anterior",

        nomeMes(anterior)

    );


    texto(

        "rf-mes-atual",

        nomeMes(agora)

    );


    texto(

        "rf-dados-anterior",

        `Saldo: ${moeda(

            somar(rendasDoMes(mes)) -

            somar(gastosDoMes(mes))

        )}`

    );


    texto(

        "rf-dados-atual",

        `Saldo: ${moeda(balanco.saldo)}`

    );

}


// ANÁLISE DO BALANÇO

function atualizarAnalise({
    entradas,
    saidas,
    saldo
}) {

    texto(

        "rf-texto-analise",

        !entradas && !saidas

            ? "Registre seus recebimentos e despesas para acompanhar seu mês."

            : `Neste mês, entraram ${moeda(entradas)} e saíram ${moeda(saidas)}. Seu balanço é de ${moeda(saldo)}.`

    );

}


// ATUALIZAR TODA A PÁGINA

function atualizarTela() {

    const agora = new Date();

    const mes = chaveMes(agora);


    texto(

        "rf-periodo-atual",

        nomeMes(agora)

    );


    const balanco = atualizarBalanco(mes);


    atualizarPlanejamento(balanco.saldo);

    atualizarCategorias(mes);

    atualizarContas();

    atualizarComparacao(agora, balanco);

    atualizarAnalise(balanco);

}


// ==========================================
// 7. CONSULTAS AO SUPABASE EXISTENTE
// ==========================================

async function buscarTabela(tabela) {

    const registros = [];


    for (let inicio = 0; ; inicio += 500) {

        const { data, error } = await supabase

            .from(tabela)

            .select("*")

            .eq("user_id", usuarioId)

            .order("id")

            .range(inicio, inicio + 499);


        if (error) throw error;


        registros.push(...data);


        if (data.length < 500) {

            return registros;

        }

    }

}


// CONTROLAR BOTÕES

function controlarBotoes() {

    $("rf-salvar-renda").disabled =
        !pronto || carregando;

    $("rf-salvar-gasto").disabled =
        !pronto || carregando;

}


// CARREGAR DADOS FINANCEIROS

async function carregarDados() {

    pronto = false;

    controlarBotoes();


    const { data, error } =
        await supabase.auth.getUser();


    if (error || !data?.user) {

        throw new Error(
            "Usuário não autenticado."
        );

    }


    usuarioId = data.user.id;


    // ATUALIZAR CONTAS RECORRENTES
    // UTILIZA A FUNÇÃO JÁ EXISTENTE NO SUPABASE

    erroRecorrencia = false;


    try {

        const { error } = await supabase.rpc(

            "gerar_contas_recorrentes"

        );


        if (error) throw error;


    } catch (e) {

        erroRecorrencia = true;

        console.error(
            "Erro nas recorrências:",
            e
        );

    }


    // BUSCAR RENDAS E GASTOS DO USUÁRIO

    [rendas, gastos] = await Promise.all([

        buscarTabela("rendas"),

        buscarTabela("gastos")

    ]);


    atualizarTela();

    pronto = true;

    controlarBotoes();

}


// ==========================================
// 8. REGISTRAR RENDA E GASTO
// ==========================================

async function registrar(tipo) {

    if (!pronto || carregando) return;


    const renda = tipo === "renda";

    const form = $("rf-form-" + tipo);

    const msg = "rf-mensagem-" + tipo;


    if (!form.reportValidity()) return;


    const descricao = $(

        "rf-" + tipo + "-descricao"

    ).value.trim();


    const valor = Number(

        $("rf-" + tipo + "-valor").value

    );


    const data = $(

        "rf-" + tipo + "-data"

    ).value;


    // VALIDAR INFORMAÇÕES

    if (

        !descricao ||

        descricao.length > 100 ||

        !Number.isFinite(valor) ||

        valor <= 0 ||

        !data ||

        Math.abs(
            valor * 100 - Math.round(valor * 100)
        ) > 0.0001

    ) {

        mensagem(

            msg,

            "Confira a descrição, o valor e a data.",

            true

        );

        return;

    }


    // GASTOS FUTUROS

    if (!renda && data > hojeISO()) {

        mensagem(

            msg,

            "Para gastos futuros, use Contas e Vencimentos.",

            true

        );

        return;

    }


    // DEFINIR SITUAÇÃO DA RENDA

    const status = data > hojeISO()

        ? "previsto"

        : "recebido";


    // ORGANIZAR REGISTRO

    const registro = renda ? {

        user_id: usuarioId,

        descricao,

        valor,

        data,

        tipo: "variavel",

        status,

        data_recebimento:

            status === "recebido"
                ? data
                : null

    } : {

        user_id: usuarioId,

        descricao,

        valor,

        data,

        categoria: $("rf-gasto-categoria").value,

        status: "pago",

        tipo: "variavel",

        prioridade: "ocasional",

        data_pagamento: data

    };


    // IMPEDIR ENVIOS REPETIDOS

    carregando = true;

    controlarBotoes();

    mensagem(msg, "");


    try {

        // SALVAR NO BANCO DE DADOS

        const { error } = await supabase

            .from(renda ? "rendas" : "gastos")

            .insert(registro);


        if (error) throw error;


        form.reset();


        // ATUALIZAR INDICADORES

        try {

            await carregarDados();


            mensagem(

                msg,

                renda && status === "previsto"

                    ? "Renda prevista cadastrada com sucesso!"

                    : "Registro salvo com sucesso!"

            );


        } catch (e) {

            console.error(e);


            mensagem(

                msg,

                "Registro salvo. Recarregue a página para atualizar o resumo.",

                true

            );

        }


    } catch (e) {

        console.error(e);


        mensagem(

            msg,

            "Não foi possível confirmar o cadastro. Confira os registros antes de tentar novamente.",

            true

        );


    } finally {

        carregando = false;

        controlarBotoes();

    }

}


// EVENTOS DOS FORMULÁRIOS

for (const tipo of ["renda", "gasto"]) {

    $("rf-salvar-" + tipo).addEventListener(

        "click",

        () => registrar(tipo)

    );


    $("rf-form-" + tipo).addEventListener(

        "submit",

        e => {

            e.preventDefault();

            registrar(tipo);

        }

    );

}


// ==========================================
// 9. CARREGAMENTO INICIAL
// ==========================================

carregarDados().catch(e => {

    console.error(

        "Erro no resumo financeiro:",

        e

    );


    texto(

        "rf-planejamento-estado",

        "Não foi possível carregar seus dados. Confira sua conexão e recarregue a página."

    );


    alert(

        "Não foi possível carregar os dados financeiros."

    );

});