import { supabase } from "./supabase.js";
import { avisarB6, confirmarB6, perguntarB6 } from "./modais.js";

// ==========================================
// BASE 6 — MEUS GASTOS
// ==========================================

const $ = id => document.getElementById(id);

const moeda = valor =>
    new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    }).format(Number(valor) || 0);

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

const dataBR = data =>
    data ? data.split("-").reverse().join("/") : "—";

function hojeLocal() {
    const agora = new Date();

    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

const mesAtual = () => hojeLocal().slice(0, 7);

let gastos = [];
let usuarioId = null;

// ==========================================
// MENSAGENS
// ==========================================

function mensagem(id, texto, erro = false) {
    const elemento = $(id);

    if (!elemento) return;

    elemento.textContent = texto;
    elemento.hidden = !texto;
    elemento.style.color = erro ? "#b42318" : "#147d52";
}

// ==========================================
// AUTENTICAÇÃO
// ==========================================

async function obterUsuario() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        throw new Error("Sessão expirada. Faça login novamente.");
    }

    usuarioId = data.user.id;

    return usuarioId;
}

// ==========================================
// DADOS DOS FORMULÁRIOS
// ==========================================

function dadosFormulario(prefixo) {

    const descricao = $(`${prefixo}-descricao`).value.trim();
    const valor = Number($(`${prefixo}-valor`).value);
    const categoria = $(`${prefixo}-categoria`).value;
    const tipo = $(`${prefixo}-tipo`).value;
    const data = $(`${prefixo}-data`).value;

    const prioridade = prefixo === "pago"
        ? ($("pago-prioridade").value || null)
        : null;

    if (
        !descricao ||
        !Number.isFinite(valor) ||
        valor <= 0 ||
        !categorias[categoria] ||
        !["fixo", "variavel"].includes(tipo) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data)
    ) {
        throw new Error(
            "Confira a descrição, categoria, tipo, valor e data."
        );
    }

    return {
        descricao,
        valor,
        categoria,
        tipo,
        data,
        prioridade
    };
}

// ==========================================
// CADASTRAR GASTOS
// ==========================================

async function registrar(prefixo) {

    const ehPago = prefixo === "pago";

    const form = $(
        ehPago ? "form-gasto-pago" : "form-conta-pendente"
    );

    const botao = $(
        ehPago ? "salvar-gasto-pago" : "salvar-conta-pendente"
    );

    const msgId = ehPago
        ? "mensagem-gasto-pago"
        : "mensagem-conta-pendente";

    if (!form.reportValidity()) return;

    botao.disabled = true;

    mensagem(msgId, "Salvando...");

    try {

        const user_id = await obterUsuario();

        const dados = dadosFormulario(
            ehPago ? "pago" : "pendente"
        );

        const { error } = await supabase
            .from("gastos")
            .insert({
                ...dados,
                user_id,
                status: ehPago ? "pago" : "previsto",
                data_pagamento: ehPago ? dados.data : null
            });

        if (error) throw error;

        form.reset();

        mensagem(
            msgId,
            ehPago
                ? "Gasto salvo com sucesso!"
                : "Conta prevista salva com sucesso!"
        );

        await carregarGastos();

    } catch (erro) {
        console.error("Erro ao salvar gasto:", erro);

        mensagem(
            msgId,
            erro.message || "Não foi possível salvar.",
            true
        );

    } finally {
        botao.disabled = false;
    }
}

// ==========================================
// CARREGAR COMPRAS PARCELADAS
// ==========================================

async function carregarParcelamentos() {

    try {
        const user_id = await obterUsuario();

        const { data, error } = await supabase
            .from("compras_parceladas")
            .select("*")
            .eq("user_id", user_id)
            .order("primeiro_vencimento", {
                ascending: true
            });

        if (error) throw error;

        const lista = $("gastos-parcelas-lista");
        const vazio = $("gastos-parcelas-vazio");

        lista.replaceChildren();

        if (!data || data.length === 0) {
            lista.hidden = true;
            vazio.hidden = false;
            return;
        }

        lista.hidden = false;
        vazio.hidden = true;

        for (const compra of data) {

            const parcelas = gastos.filter(
                gasto => gasto.compra_parcelada_id === compra.id
            );

            const pagas = parcelas.filter(
                gasto => gasto.status === "pago"
            );

            const pendentes = parcelas.filter(
                gasto => gasto.status === "previsto"
            );

            const totalPendente = pendentes.reduce(
                (total, gasto) => total + Number(gasto.valor),
                0
            );

            const item = document.createElement("li");

            const titulo = document.createElement("strong");
            titulo.textContent = compra.descricao;

            const detalhes = document.createElement("p");
            detalhes.textContent =
                `${pagas.length} de ${compra.quantidade} parcelas pagas`;

            const valor = document.createElement("p");
            valor.textContent =
                `Valor total: ${moeda(compra.valor_total)}`;

            const restante = document.createElement("p");
            restante.textContent =
                `Falta pagar: ${moeda(totalPendente)}`;

            const botaoExcluir = document.createElement("button");

            botaoExcluir.type = "button";
            botaoExcluir.textContent = "Excluir compra";
            botaoExcluir.className = "gastos-acao";

            botaoExcluir.addEventListener("click", async function () {

                botaoExcluir.disabled = true;

                try {
                    await excluirCompraParcelada(compra);
                } finally {
                    botaoExcluir.disabled = false;
                }
            });

            item.append(
                titulo,
                detalhes,
                valor,
                restante,
                botaoExcluir
            );

            lista.appendChild(item);
        }

    } catch (erro) {
        console.error("Erro ao carregar parcelamentos:", erro);
    }
}

// ==========================================
// EXCLUIR COMPRA PARCELADA
// ==========================================

async function excluirCompraParcelada(compra) {

    const confirmou = await confirmarB6(
        `Deseja excluir a compra "${compra.descricao}" e todas as suas parcelas?`
    );

    if (!confirmou) return;

    try {
        const user_id = await obterUsuario();

        const { data, error } = await supabase
            .from("compras_parceladas")
            .delete()
            .eq("id", compra.id)
            .eq("user_id", user_id)
            .select("id");

        if (error) throw error;

        if (!data || data.length !== 1) {
            throw new Error("A compra não foi excluída.");
        }

        await carregarGastos();

        avisarB6("Compra parcelada excluída com sucesso!");

    } catch (erro) {
        console.error("Erro ao excluir compra:", erro);

        avisarB6("Não foi possível excluir a compra parcelada.");
    }
}

// ==========================================
// CARREGAR GASTOS DO SUPABASE
// ==========================================

async function carregarGastos(opcoesHistorico) {

    try {
        const user_id = await obterUsuario();

        const { data, error } = await supabase
            .from("gastos")
            .select(
                "id,user_id,descricao,categoria,tipo,valor,data,status,data_pagamento,prioridade,compra_parcelada_id,numero_parcela,total_parcelas,recorrencia_id"
            )
            .eq("user_id", user_id)
            .order("data", { ascending: false });

        if (error) throw error;

        gastos = data || [];

        atualizarIndicadores();
        mostrarHistorico(opcoesHistorico);
        mostrarCategorias();

        await carregarParcelamentos();

    } catch (erro) {
        console.error("Erro ao carregar gastos:", erro);

        avisarB6(
            erro.message || "Não foi possível carregar os gastos."
        );
    }
}

// ==========================================
// INDICADORES FINANCEIROS
// ==========================================

function atualizarIndicadores() {

    const mes = mesAtual();

    const pagosMes = gastos.filter(g =>
        g.status === "pago" &&
        (g.data_pagamento || g.data || "").slice(0, 7) === mes
    );

    const soma = lista =>
        lista.reduce(
            (total, g) => total + Number(g.valor),
            0
        );

    $("gastos-total-pago").textContent = moeda(
        soma(pagosMes)
    );

    $("gastos-total-fixos").textContent = moeda(
        soma(pagosMes.filter(g => g.tipo === "fixo"))
    );

    $("gastos-total-variaveis").textContent = moeda(
        soma(pagosMes.filter(g => g.tipo === "variavel"))
    );

    // TOTAL PENDENTE APENAS DO MÊS ATUAL

$("gastos-total-pendente").textContent = moeda(
    soma(gastos.filter(g =>
        g.status === "previsto" &&
        (g.data || "").slice(0, 7) === mes
    ))
);

    $("gastos-periodo").textContent =
        new Intl.DateTimeFormat("pt-BR", {
            month: "long",
            year: "numeric"
        }).format(new Date());
}

// ==========================================
// ELEMENTOS DO HISTÓRICO
// ==========================================

function celula(tr, texto) {

    const td = document.createElement("td");

    td.textContent = texto;

    tr.appendChild(td);

    return td;
}

function botaoAcao(texto, acao) {

    const botao = document.createElement("button");

    botao.type = "button";
    botao.textContent = texto;
    botao.className = "gastos-acao";

    botao.addEventListener("click", async () => {

        botao.disabled = true;

        try {
            await acao();
        } finally {
            botao.disabled = false;
        }
    });

    return botao;
}

// ==========================================
// ANOS DISPONÍVEIS NO HISTÓRICO
// ==========================================

function atualizarAnosHistorico() {
    const campo = $("filtro-ano");
    const anoAtual = mesAtual().slice(0, 4);
    const selecionado = campo.value || anoAtual;
    const anos = new Set([anoAtual, selecionado]);

    for (const gasto of gastos) {
        const ano = (gasto.data || "").slice(0, 4);

        if (/^\d{4}$/.test(ano)) anos.add(ano);
    }

    campo.replaceChildren();

    for (const ano of [...anos].sort((a, b) => Number(b) - Number(a))) {
        campo.add(new Option(ano, ano));
    }

    campo.value = selecionado;
}

// ==========================================
// CRIAR LINHA DO HISTÓRICO
// ==========================================

function criarLinhaHistorico(gasto) {
    const tr = document.createElement("tr");

    celula(tr, gasto.descricao);
    celula(tr, categorias[gasto.categoria] || gasto.categoria);
    celula(tr, dataBR(gasto.data));
    celula(tr, moeda(gasto.valor));
    celula(tr, gasto.status === "pago" ? "Pago" : "Pendente");

    const acoes = celula(tr, "");

    if (gasto.status === "previsto") {

        acoes.appendChild(botaoAcao(
            "Marcar como pago",
            () => marcarComoPago(gasto)
        ));
    }

    if (!gasto.compra_parcelada_id) {

        acoes.appendChild(botaoAcao(
            "Editar",
            () => editarGasto(gasto)
        ));

        acoes.appendChild(botaoAcao(
            "Excluir",
            () => excluirGasto(gasto)
        ));
    }

    return { tr, acoes };
}

// ==========================================
// MOSTRAR HISTÓRICO MENSAL
// ==========================================

function mostrarHistorico({ manterExpansao = false } = {}) {

    atualizarAnosHistorico();

    const corpo = $("gastos-historico-corpo");
    const recorrenciasAbertas = new Set();

    if (manterExpansao) {
        for (const botao of corpo.querySelectorAll('.gastos-expandir[aria-expanded="true"]')) {
            recorrenciasAbertas.add(botao.dataset.recorrenciaId);
        }
    }

    corpo.replaceChildren();

    // VALORES DOS FILTROS

    const categoria = $("filtro-categoria").value;
    const situacao = $("filtro-situacao").value;
    const tipo = $("filtro-tipo").value;

    const periodo =
        `${$("filtro-ano").value}-${$("filtro-mes").value}`;

    // FILTRAR GASTOS DO PERÍODO

    const filtrados = gastos.filter(g =>
        (g.data || "").slice(0, 7) === periodo &&
        (categoria === "todas" || g.categoria === categoria) &&
        (tipo === "todos" || g.tipo === tipo) &&
        (
            situacao === "todas" ||
            g.status === (
                situacao === "pendente" ? "previsto" : situacao
            )
        )
    );

    // HISTÓRICO SEM REGISTROS

    if (!filtrados.length) {

        const tr = document.createElement("tr");

        const td = celula(
            tr,
            "Nenhum gasto encontrado neste período."
        );

        td.colSpan = 6;
        td.className = "gastos-tabela-vazia";

        corpo.appendChild(tr);

        return;
    }

    // IDENTIFICAR RECORRÊNCIAS JÁ EXIBIDAS

    const recorrenciasExibidas = new Set();

    for (const gasto of filtrados) {

        const id = gasto.recorrencia_id;

        // EVITAR REPETIÇÃO DA MESMA CONTA

        if (id && recorrenciasExibidas.has(id)) continue;

        const { tr, acoes } = criarLinhaHistorico(gasto);

        corpo.appendChild(tr);

        // GASTOS NORMAIS CONTINUAM COMO ANTES

        if (!id) continue;

        recorrenciasExibidas.add(id);

        // IDENTIFICAR VISUALMENTE A CONTA RECORRENTE

        const etiqueta = document.createElement("small");

        etiqueta.className = "gastos-recorrencia-etiqueta";
        etiqueta.textContent = "Conta recorrente";

        tr.cells[0].appendChild(etiqueta);

        // BUSCAR OS DEMAIS VENCIMENTOS DA MESMA CONTA

        const outros = gastos.filter(g =>
            g.recorrencia_id === id &&
            g.id !== gasto.id
        );

        // BOTÃO DE EXPANSÃO

        const botao = document.createElement("button");

        botao.type = "button";
        botao.className = "gastos-acao gastos-expandir";
        botao.dataset.recorrenciaId = id;
        botao.textContent = "▾";

        botao.setAttribute("aria-expanded", "false");

        botao.setAttribute(
            "aria-label",
            `Mostrar outros vencimentos de ${gasto.descricao}`
        );

        // OS DETALHES SÃO CRIADOS SOMENTE AO EXPANDIR

        let detalhes = [];

        function alternarDetalhes() {

            const abrir =
                botao.getAttribute("aria-expanded") === "false";

            // CRIAR O HISTÓRICO DA RECORRÊNCIA

            if (abrir && detalhes.length === 0) {

                detalhes = outros.map(g => {
                    const { tr: linha } = criarLinhaHistorico(g);
                    linha.dataset.status = g.status === "pago" ? "pago" : "pendente";
                    return linha;
                });

                if (!detalhes.length) {

                    const linha = document.createElement("tr");

                    const td = celula(
                        linha,
                        "Nenhum outro vencimento registrado."
                    );

                    td.colSpan = 6;

                    detalhes.push(linha);
                }

                for (const linha of detalhes) {
                    linha.classList.add(
                        "gastos-recorrencia-detalhe"
                    );
                }

                tr.after(...detalhes);
            }

            // ABRIR OU FECHAR OS VENCIMENTOS

            detalhes.forEach(linha => {
                linha.hidden = !abrir;
            });

            botao.setAttribute(
                "aria-expanded",
                String(abrir)
            );

            botao.textContent = abrir ? "▴" : "▾";

            botao.setAttribute(
                "aria-label",
                `${abrir ? "Ocultar" : "Mostrar"} outros vencimentos de ${gasto.descricao}`
            );
        }

        botao.addEventListener("click", alternarDetalhes);

        acoes.appendChild(botao);

        if (recorrenciasAbertas.has(botao.dataset.recorrenciaId)) {
            alternarDetalhes();
        }
    }
}

// ==========================================
// ATUALIZAR REGISTRO NO SUPABASE
// ==========================================

async function atualizarRegistro(gasto, alteracoes, opcoesHistorico) {

    try {
        const user_id = await obterUsuario();

        const { data, error } = await supabase
            .from("gastos")
            .update(alteracoes)
            .eq("id", gasto.id)
            .eq("user_id", user_id)
            .eq("status", gasto.status)
            .select("id");

        if (error) throw error;

        if (data?.length !== 1) {
            throw new Error(
                "Registro não atualizado. Confira as permissões."
            );
        }

        await carregarGastos(opcoesHistorico);

        return true;

    } catch (erro) {
        console.error("Erro ao atualizar gasto:", erro);

        avisarB6(
            erro.message || "Não foi possível atualizar o gasto."
        );

        return false;
    }
}

// ==========================================
// MARCAR CONTA COMO PAGA
// ==========================================

async function marcarComoPago(gasto) {

    if (!await confirmarB6(
        `Marcar "${gasto.descricao}" como pago hoje?`
    )) return;

    const sucesso = await atualizarRegistro(gasto, {
        status: "pago",
        data_pagamento: hojeLocal()
    }, { manterExpansao: Boolean(gasto.recorrencia_id) });

    if (sucesso) {
        avisarB6("Pagamento registrado!");
    }
}

// ==========================================
// EDITAR GASTO
// ==========================================

async function editarGasto(gasto) {

    const descricaoInput = await perguntarB6(
        "Descrição:",
        gasto.descricao
    );

    if (descricaoInput === null) return;

    const valorInput = await perguntarB6(
        "Valor (R$):",
        gasto.valor
    );

    if (valorInput === null) return;

    const categoriaInput = await perguntarB6(
        `Categoria (${Object.keys(categorias).join(", ")}):`,
        gasto.categoria
    );

    if (categoriaInput === null) return;

    const tipoInput = await perguntarB6(
        "Tipo (fixo ou variavel):",
        gasto.tipo
    );

    if (tipoInput === null) return;

    const dataInput = await perguntarB6(
        "Data (AAAA-MM-DD):",
        gasto.data
    );

    if (dataInput === null) return;

    const descricao = descricaoInput.trim();

    const valor = Number(
        valorInput.trim().replace(",", ".")
    );

    const categoria = categoriaInput.trim().toLowerCase();
    const tipo = tipoInput.trim().toLowerCase();
    const data = dataInput.trim();

    const dataValida =
        /^\d{4}-\d{2}-\d{2}$/.test(data) &&
        !Number.isNaN(new Date(data).getTime()) &&
        new Date(data).toISOString().slice(0, 10) === data;

    if (
        !descricao ||
        !Number.isFinite(valor) ||
        valor <= 0 ||
        !categorias[categoria] ||
        !["fixo", "variavel"].includes(tipo) ||
        !dataValida
    ) {
        avisarB6("Dados inválidos. Nenhuma alteração foi salva.");

        return;
    }

    const alteracoes = {
        descricao,
        valor,
        categoria,
        tipo,
        data
    };

    if (gasto.status === "pago") {
        alteracoes.data_pagamento = data;
    }

    const sucesso = await atualizarRegistro(
        gasto,
        alteracoes
    );

    if (sucesso) {
        avisarB6("Gasto atualizado!");
    }
}

// ==========================================
// EXCLUIR GASTO
// ==========================================

async function excluirGasto(gasto) {

    const confirmou = await confirmarB6(
        `Excluir definitivamente "${gasto.descricao}" (${moeda(gasto.valor)})?`
    );

    if (!confirmou) return;

    try {
        const user_id = await obterUsuario();

        const { data, error } = await supabase
            .from("gastos")
            .delete()
            .eq("id", gasto.id)
            .eq("user_id", user_id)
            .eq("status", gasto.status)
            .select("id");

        if (error) throw error;

        if (data?.length !== 1) {
            throw new Error(
                "Registro não excluído. Confira as permissões."
            );
        }

        await carregarGastos();

        avisarB6("Gasto excluído!");

    } catch (erro) {
        console.error("Erro ao excluir gasto:", erro);

        avisarB6(
            erro.message || "Não foi possível excluir o gasto."
        );
    }
}

// ==========================================
// GASTOS POR CATEGORIA
// ==========================================

function mostrarCategorias() {

    const grafico = $("gastos-grafico-real");
    const graficoVazio = $("gastos-grafico-vazio");
    const legenda = $("gastos-categorias-valores");
    const legendaPadrao = $("gastos-legenda-padrao");
    const aviso = $("gastos-categorias-vazio");

    if (!grafico || !legenda) return;

    // CORES FIXAS DE CADA CATEGORIA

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

    const nomes = {
        alimentacao: "Alimentação",
        moradia: "Moradia",
        transporte: "Transporte",
        saude: "Saúde",
        educacao: "Educação",
        lazer: "Lazer",
        dividas: "Dívidas e parcelas",
        outros: "Outros"
    };

    // IDENTIFICAR O MÊS ATUAL

    const hoje = new Date();

    const mesAtual =
        `${hoje.getFullYear()}-` +
        `${String(hoje.getMonth() + 1).padStart(2, "0")}`;

    // FILTRAR GASTOS PAGOS DO MÊS

    const gastosPagos = gastos.filter(gasto => {

        const data = gasto.data_pagamento || gasto.data;

        return (
            gasto.status === "pago" &&
            typeof data === "string" &&
            data.slice(0, 7) === mesAtual
        );
    });

    // AGRUPAR VALORES POR CATEGORIA

    const valores = {};

    gastosPagos.forEach(gasto => {

        const categoria = Object.hasOwn(cores, gasto.categoria)
            ? gasto.categoria
            : "outros";

        const valor = Math.round(Number(gasto.valor) * 100);

        if (!Number.isFinite(valor) || valor <= 0) return;

        valores[categoria] =
            (valores[categoria] || 0) + valor;
    });

    // ORDENAR DO MAIOR PARA O MENOR

    const itens = Object.entries(valores).sort(
        (a, b) => b[1] - a[1]
    );

    const total = itens.reduce(
        (soma, [, valor]) => soma + valor,
        0
    );

    // LIMPAR RESULTADOS ANTERIORES

    legenda.replaceChildren();

    const possuiDados = total > 0;

    grafico.hidden = !possuiDados;
    legenda.hidden = !possuiDados;

    if (graficoVazio) {
        graficoVazio.hidden = possuiDados;
    }

    if (legendaPadrao) {
        legendaPadrao.hidden = possuiDados;
    }

    if (aviso) {
        aviso.hidden = possuiDados;
    }

    if (!possuiDados) {
        grafico.style.background = "";
        return;
    }

    // MONTAR GRÁFICO

    let inicio = 0;

    const partes = [];

    itens.forEach(([categoria, valor], indice) => {

        const porcentagem = (valor / total) * 100;

        const fim = indice === itens.length - 1
            ? 100
            : inicio + porcentagem;

        const cor = cores[categoria];

        partes.push(`${cor} ${inicio}% ${fim}%`);

        inicio = fim;

        // CRIAR ITEM DA LEGENDA

        const li = document.createElement("li");

        const marcador = document.createElement("span");

        marcador.className = "legenda-cor";
        marcador.style.backgroundColor = cor;

        marcador.setAttribute("aria-hidden", "true");

        const nome = document.createElement("span");

        nome.className = "gastos-categoria-nome";
        nome.textContent = nomes[categoria];

        const valorTexto = document.createElement("span");

        valorTexto.className = "gastos-categoria-valor";

        valorTexto.textContent =
            (valor / 100).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL"
            });

        const percentualTexto = document.createElement("span");

        percentualTexto.className = "gastos-categoria-percentual";

        percentualTexto.textContent =
            porcentagem.toLocaleString("pt-BR", {
                maximumFractionDigits: 1
            }) + "%";

        li.append(
            marcador,
            nome,
            valorTexto,
            percentualTexto
        );

        legenda.appendChild(li);
    });

    grafico.style.background =
        `conic-gradient(${partes.join(", ")})`;
}

// ==========================================
// EVENTOS DOS FORMULÁRIOS
// ==========================================

$("salvar-gasto-pago").addEventListener(
    "click",
    () => registrar("pago")
);

$("salvar-conta-pendente").addEventListener(
    "click",
    () => registrar("pendente")
);

$("form-gasto-pago").addEventListener(
    "submit",
    e => {
        e.preventDefault();
        registrar("pago");
    }
);

$("form-conta-pendente").addEventListener(
    "submit",
    e => {
        e.preventDefault();
        registrar("pendente");
    }
);

// ==========================================
// FILTROS DO HISTÓRICO
// ==========================================

$("filtro-categoria").addEventListener(
    "change",
    mostrarHistorico
);

$("filtro-situacao").addEventListener(
    "change",
    mostrarHistorico
);

// SELECIONAR O MÊS E ANO ATUAIS AUTOMATICAMENTE

$("filtro-mes").value = mesAtual().slice(5);

atualizarAnosHistorico();

// ATIVAR FILTROS DE TIPO, MÊS E ANO

for (const id of ["filtro-tipo", "filtro-mes", "filtro-ano"]) {

    $(id).addEventListener(
        "change",
        mostrarHistorico
    );
}

$("gastos-form-filtros").addEventListener(
    "submit",
    e => e.preventDefault()
);

// ==========================================
// COMPRAS PARCELADAS
// ==========================================

$("salvar-compra-parcelada").addEventListener(
    "click",
    registrarCompraParcelada
);

$("form-compra-parcelada").addEventListener(
    "submit",
    function (event) {
        event.preventDefault();
        registrarCompraParcelada();
    }
);

async function registrarCompraParcelada() {

    const formulario = $("form-compra-parcelada");
    const botao = $("salvar-compra-parcelada");

    if (!formulario.reportValidity()) return;

    const descricao = $("parcela-descricao").value.trim();
    const valorTotal = Number($("parcela-total").value);
    const quantidade = Number($("parcela-quantidade").value);

    const primeiroVencimento =
        $("parcela-primeiro-vencimento").value;

    if (
        !descricao ||
        !Number.isFinite(valorTotal) ||
        valorTotal <= 0 ||
        Math.round(valorTotal * 100) < quantidade ||
        !Number.isInteger(quantidade) ||
        quantidade < 2 ||
        quantidade > 120 ||
        !primeiroVencimento
    ) {
        mensagem(
            "mensagem-parcelamento",
            "Confira os dados da compra.",
            true
        );

        return;
    }

    botao.disabled = true;

    mensagem(
        "mensagem-parcelamento",
        "Salvando parcelas..."
    );

    try {

        await obterUsuario();

        const { data, error } = await supabase.rpc(
            "criar_compra_parcelada",
            {
                p_descricao: descricao,
                p_valor_total: valorTotal,
                p_quantidade: quantidade,
                p_primeiro_vencimento: primeiroVencimento
            }
        );

        if (error) throw error;

        console.log("Compra cadastrada:", data);

        formulario.reset();

        await carregarGastos();
        await carregarParcelamentos();

        mensagem(
            "mensagem-parcelamento",
            "Compra parcelada cadastrada com sucesso!"
        );

    } catch (erro) {
        console.error("Erro ao cadastrar parcelas:", erro);

        mensagem(
            "mensagem-parcelamento",
            erro.message || "Erro ao salvar compra.",
            true
        );

    } finally {
        botao.disabled = false;
    }
}

// ==========================================
// COLUNA DE AÇÕES
// ==========================================

const cabecalhoHistorico = document.querySelector(
    ".gastos-tabela thead tr"
);

if (
    cabecalhoHistorico &&
    cabecalhoHistorico.children.length === 5
) {
    const th = document.createElement("th");

    th.scope = "col";
    th.textContent = "Ações";

    cabecalhoHistorico.appendChild(th);
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

carregarGastos();