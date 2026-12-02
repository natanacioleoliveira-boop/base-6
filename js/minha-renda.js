import { supabase } from "./supabase.js";
import { avisarB6, confirmarB6, perguntarB6 } from "./modais.js";

// ==========================================
// 1. ELEMENTOS DO HTML
// ==========================================

const formulario = document.querySelector("#form-renda-recebida");
const mensagem = document.querySelector("#mensagem-renda-recebida");
const botaoSalvar = document.querySelector("#salvar-renda-recebida");

const totalRecebidoElemento = document.querySelector("#renda-total-recebido");
const totalFixoElemento = document.querySelector("#renda-total-fixa");
const totalVariavelElemento = document.querySelector("#renda-total-variavel");
const periodoElemento = document.querySelector("#renda-periodo");


// ==========================================
// 2. FORMATAR VALORES EM REAIS
// ==========================================

function formatarMoeda(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


// ==========================================
// HISTÓRICO DE RECEBIMENTOS
// ==========================================

function mostrarHistorico(rendas) {

    const corpoTabela = document.querySelector("#renda-historico-corpo");

    const recebimentos = rendas.filter(renda =>
        renda.status === "recebido"
    );

    corpoTabela.replaceChildren();

    // HISTÓRICO VAZIO

    if (recebimentos.length === 0) {

        const linha = document.createElement("tr");
        const coluna = document.createElement("td");

        coluna.colSpan = 5;
        coluna.className = "renda-tabela-vazia";

        coluna.textContent =
            "Você ainda não registrou nenhum recebimento.";

        linha.appendChild(coluna);
        corpoTabela.appendChild(linha);

        return;
    }

    // MOSTRAR RECEBIMENTOS

    recebimentos.forEach(function (renda) {

        const linha = document.createElement("tr");

        const origem = document.createElement("td");
        origem.textContent = renda.descricao;

        const tipo = document.createElement("td");
        tipo.textContent = renda.tipo === "fixa"
            ? "Fixa"
            : "Variável";

        const data = document.createElement("td");

        const dataRecebimento =
            renda.data_recebimento || renda.data;

        data.textContent = dataRecebimento
            ? dataRecebimento.split("-").reverse().join("/")
            : "Sem data";

        const valor = document.createElement("td");
        valor.textContent = formatarMoeda(renda.valor);

        const acoes = document.createElement("td");

        // ==========================================
        // EDITAR RECEBIMENTO
        // ==========================================

        const botaoEditar = document.createElement("button");

        botaoEditar.type = "button";
        botaoEditar.className = "renda-botao-editar";
        botaoEditar.textContent = "Editar";

        botaoEditar.addEventListener("click", async function () {

            const novaDescricao = await perguntarB6(
                "Descrição do recebimento:",
                renda.descricao
            );

            if (novaDescricao === null) return;

            const descricao = novaDescricao.trim();

            if (!descricao) {
                avisarB6("A descrição não pode ficar vazia.");
                return;
            }

            const novoValor = await perguntarB6(
                "Novo valor do recebimento:",
                renda.valor
            );

            if (novoValor === null) return;

            const valor = Number(novoValor.replace(",", "."));

            if (!Number.isFinite(valor) || valor <= 0) {
                avisarB6("Digite um valor válido.");
                return;
            }

            const novoTipo = await perguntarB6(
                "Tipo de renda (fixa ou variavel):",
                renda.tipo
            );

            if (novoTipo === null) return;

            const tipo = novoTipo.trim().toLowerCase();

            if (!["fixa", "variavel"].includes(tipo)) {
                avisarB6("Escolha fixa ou variavel.");
                return;
            }

            const novaData = await perguntarB6(
                "Data do recebimento (AAAA-MM-DD):",
                renda.data_recebimento || renda.data
            );

            if (novaData === null) return;

            const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(novaData);

            if (!dataValida) {
                avisarB6("Use o formato AAAA-MM-DD.");
                return;
            }

            botaoEditar.disabled = true;

            try {

                const { data: usuarioData, error: erroUsuario } =
                    await supabase.auth.getUser();

                if (erroUsuario || !usuarioData.user) {
                    window.location.replace("login.html");
                    return;
                }

                const { data, error } = await supabase
                    .from("rendas")
                    .update({
                        descricao: descricao,
                        tipo: tipo,
                        valor: valor,
                        data: novaData,
                        data_recebimento: novaData
                    })
                    .eq("id", renda.id)
                    .eq("user_id", usuarioData.user.id)
                    .eq("status", "recebido")
                    .select("id");

                if (error) {
                    console.error("Erro ao editar renda:", error);
                    avisarB6("Não foi possível editar o recebimento.");
                    return;
                }

                if (!data || data.length !== 1) {
                    avisarB6(
                        "O recebimento não foi encontrado ou não pôde ser alterado."
                    );
                    return;
                }

                await carregarRendas();

                avisarB6("Recebimento atualizado com sucesso!");

            } catch (erro) {

                console.error("Erro inesperado:", erro);
                avisarB6("Ocorreu um erro ao editar.");

            } finally {

                botaoEditar.disabled = false;

            }
        });

        acoes.appendChild(botaoEditar);


        // ==========================================
        // EXCLUIR RECEBIMENTO
        // ==========================================

        const botaoExcluir = document.createElement("button");

        botaoExcluir.type = "button";
        botaoExcluir.className = "renda-botao-excluir";
        botaoExcluir.textContent = "Excluir";

        botaoExcluir.addEventListener("click", async function () {

            const confirmou = await confirmarB6(
                `Deseja realmente excluir "${renda.descricao}" de ${formatarMoeda(renda.valor)}?`
            );

            if (!confirmou) return;

            botaoExcluir.disabled = true;

            try {

                const { data: usuarioData, error: erroUsuario } =
                    await supabase.auth.getUser();

                if (erroUsuario || !usuarioData.user) {
                    window.location.replace("login.html");
                    return;
                }

                const { data, error } = await supabase
                    .from("rendas")
                    .delete()
                    .eq("id", renda.id)
                    .eq("user_id", usuarioData.user.id)
                    .eq("status", "recebido")
                    .select("id");

                if (error) {
                    console.error("Erro ao excluir renda:", error);
                    avisarB6("Não foi possível excluir o recebimento.");
                    return;
                }

                if (!data || data.length !== 1) {
                    avisarB6(
                        "O registro não foi excluído. Verifique as permissões."
                    );
                    return;
                }

                await carregarRendas();

                avisarB6("Recebimento excluído com sucesso!");

            } catch (erro) {

                console.error("Erro inesperado:", erro);
                avisarB6("Ocorreu um erro ao excluir.");

            } finally {

                botaoExcluir.disabled = false;

            }
        });

        acoes.appendChild(botaoExcluir);

        linha.appendChild(origem);
        linha.appendChild(tipo);
        linha.appendChild(data);
        linha.appendChild(valor);
        linha.appendChild(acoes);

        corpoTabela.appendChild(linha);
    });
}


// ==========================================
// RECEBIMENTOS PENDENTES
// ==========================================

function mostrarPendentes(rendas) {

    const lista = document.querySelector("#renda-pendentes-lista");

    const mensagemVazia = document.querySelector(
        "#renda-pendentes-vazio"
    );

    if (!lista) return;

    const pendentes = rendas.filter(renda =>
        renda.status === "previsto"
    );

    lista.replaceChildren();

    if (pendentes.length === 0) {
        lista.hidden = true;
        mensagemVazia.hidden = false;
        return;
    }

    lista.hidden = false;
    mensagemVazia.hidden = true;

    pendentes.forEach(function (renda) {

        const item = document.createElement("li");

        item.classList.add("renda-pendente-item");

        const descricao = document.createElement("strong");
        descricao.textContent = renda.descricao;

        const detalhes = document.createElement("span");

        const dataPrevista = renda.data
            ? renda.data.split("-").reverse().join("/")
            : "Sem data";

        detalhes.textContent =
            `${dataPrevista} • ${renda.tipo === "fixa" ? "Fixa" : "Variável"}`;

        const valor = document.createElement("span");
        valor.textContent = formatarMoeda(renda.valor);

        descricao.classList.add("renda-pendente-descricao");
        detalhes.classList.add("renda-pendente-detalhes");
        valor.classList.add("renda-pendente-valor");


        // ==========================================
        // MARCAR COMO RECEBIDO
        // ==========================================

        const botaoReceber = document.createElement("button");

        botaoReceber.type = "button";
        botaoReceber.className = "renda-botao-receber";
        botaoReceber.textContent = "Marcar como recebido";

        botaoReceber.addEventListener("click", async function () {

            const confirmou = await confirmarB6(
                `Você recebeu ${formatarMoeda(renda.valor)} de ${renda.descricao} hoje?`
            );

            if (!confirmou) return;

            botaoReceber.disabled = true;
            botaoReceber.textContent = "Salvando...";

            try {

                await marcarComoRecebido(renda.id);

            } finally {

                botaoReceber.disabled = false;
                botaoReceber.textContent = "Marcar como recebido";

            }
        });


        // ==========================================
        // EDITAR PREVISÃO
        // ==========================================

        const botaoEditar = document.createElement("button");

        botaoEditar.type = "button";
        botaoEditar.className = "renda-botao-editar";
        botaoEditar.textContent = "Editar";

        botaoEditar.addEventListener("click", async function () {

            const novaDescricao = await perguntarB6(
                "Nova descrição:",
                renda.descricao
            );

            if (novaDescricao === null) return;

            const novoValor = await perguntarB6(
                "Novo valor:",
                renda.valor
            );

            if (novoValor === null) return;

            const novoTipo = await perguntarB6(
                "Tipo (fixa ou variavel):",
                renda.tipo
            );

            if (novoTipo === null) return;

            const novaData = await perguntarB6(
                "Nova data prevista (AAAA-MM-DD):",
                renda.data
            );

            if (novaData === null) return;

            const descricao = novaDescricao.trim();
            const valor = Number(novoValor.replace(",", "."));
            const tipo = novoTipo.trim().toLowerCase();

            if (
                !descricao ||
                !Number.isFinite(valor) ||
                valor <= 0 ||
                !["fixa", "variavel"].includes(tipo) ||
                !/^\d{4}-\d{2}-\d{2}$/.test(novaData) ||
                Number.isNaN(new Date(novaData).getTime()) ||
                new Date(novaData).toISOString().slice(0, 10) !== novaData
            ) {

                avisarB6("Confira os dados informados.");
                return;

            }

            const { data: usuarioData, error: erroUsuario } =
                await supabase.auth.getUser();

            if (erroUsuario || !usuarioData.user) {
                avisarB6("Sessão expirada. Faça login novamente.");
                return;
            }

            const { data, error } = await supabase
                .from("rendas")
                .update({
                    descricao: descricao,
                    valor: valor,
                    tipo: tipo,
                    data: novaData
                })
                .eq("id", renda.id)
                .eq("user_id", usuarioData.user.id)
                .eq("status", "previsto")
                .select("id");

            if (error) {
                console.error(error);
                avisarB6("Erro ao editar previsão.");
                return;
            }

            if (!data || data.length !== 1) {
                avisarB6("A previsão não foi atualizada.");
                return;
            }

            await carregarRendas();

            avisarB6("Previsão atualizada com sucesso!");
        });


        // ==========================================
        // EXCLUIR PREVISÃO
        // ==========================================

        const botaoExcluir = document.createElement("button");

        botaoExcluir.type = "button";
        botaoExcluir.className = "renda-botao-excluir";
        botaoExcluir.textContent = "Excluir";

        botaoExcluir.addEventListener("click", async function () {

            const confirmou = await confirmarB6(
                `Deseja realmente excluir a previsão "${renda.descricao}" de ${formatarMoeda(renda.valor)}?`
            );

            if (!confirmou) return;

            botaoExcluir.disabled = true;
            botaoExcluir.textContent = "Excluindo...";

            try {

                const { data: usuarioData, error: erroUsuario } =
                    await supabase.auth.getUser();

                if (erroUsuario || !usuarioData.user) {
                    avisarB6("Sessão expirada. Faça login novamente.");
                    return;
                }

                const { data, error } = await supabase
                    .from("rendas")
                    .delete()
                    .eq("id", renda.id)
                    .eq("user_id", usuarioData.user.id)
                    .eq("status", "previsto")
                    .select("id");

                if (error) {

                    console.error("Erro ao excluir previsão:", error);
                    avisarB6("Não foi possível excluir a previsão.");
                    return;

                }

                if (!data || data.length !== 1) {

                    avisarB6(
                        "A previsão não foi excluída. Verifique as permissões."
                    );

                    return;
                }

                await carregarRendas();

                avisarB6("Previsão excluída com sucesso!");

            } catch (erro) {

                console.error("Erro inesperado:", erro);
                avisarB6("Ocorreu um erro ao excluir a previsão.");

            } finally {

                botaoExcluir.disabled = false;
                botaoExcluir.textContent = "Excluir";

            }
        });

        item.appendChild(descricao);
        item.appendChild(detalhes);
        item.appendChild(valor);

        item.appendChild(botaoEditar);
        item.appendChild(botaoExcluir);
        item.appendChild(botaoReceber);

        lista.appendChild(item);
    });
}


// ==========================================
// CONFIRMAR RECEBIMENTO
// ==========================================

async function marcarComoRecebido(id) {

    const { data: usuarioData, error: erroUsuario } =
        await supabase.auth.getUser();

    if (erroUsuario || !usuarioData.user) {
        window.location.replace("login.html");
        return;
    }

    const hoje = new Date();

    const dataRecebimento = [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, "0"),
        String(hoje.getDate()).padStart(2, "0")
    ].join("-");

    const { data, error } = await supabase
        .from("rendas")
        .update({
            status: "recebido",
            data_recebimento: dataRecebimento
        })
        .eq("id", id)
        .eq("user_id", usuarioData.user.id)
        .eq("status", "previsto")
        .select("id");

    if (error) {

        console.error("Erro ao confirmar recebimento:", error);
        avisarB6("Não foi possível confirmar o recebimento.");
        return;

    }

    if (!data || data.length !== 1) {

        avisarB6(
            "Essa previsão não está mais pendente. Vamos atualizar a lista."
        );

        await carregarRendas();

        return;
    }

    await carregarRendas();

    avisarB6("Recebimento confirmado com sucesso!");
}


// ==========================================
// 3. CARREGAR RENDAS DO SUPABASE
// ==========================================

async function carregarRendas() {

    const { data: usuarioData, error: erroUsuario } =
        await supabase.auth.getUser();

    if (erroUsuario || !usuarioData.user) {
        window.location.replace("login.html");
        return;
    }

    const { data: rendas, error } = await supabase
        .from("rendas")
        .select("*")
        .eq("user_id", usuarioData.user.id)
        .order("data", { ascending: false });

    if (error) {

        console.error("Erro ao carregar rendas:", error);
        return;

    }

    mostrarHistorico(rendas);
    mostrarPendentes(rendas);
    mostrarEvolucaoRenda(rendas);


    // IDENTIFICAR MÊS E ANO ATUAIS

    const hoje = new Date();
    const anoAtual = hoje.getFullYear();
    const mesAtual = hoje.getMonth() + 1;

    const rendasDoMes = rendas.filter(function (renda) {

        if (renda.status !== "recebido") {
            return false;
        }

        const dataRecebimento =
            renda.data_recebimento || renda.data;

        const [ano, mes] = dataRecebimento
            .split("-")
            .map(Number);

        return ano === anoAtual && mes === mesAtual;
    });


    // ==========================================
    // 4. CALCULAR INDICADORES
    // ==========================================

    const totalRecebido = rendasDoMes.reduce(
        (total, renda) => total + Number(renda.valor),
        0
    );

    const totalFixo = rendasDoMes
        .filter(renda => renda.tipo === "fixa")
        .reduce(
            (total, renda) => total + Number(renda.valor),
            0
        );

    const totalVariavel = rendasDoMes
        .filter(renda => renda.tipo === "variavel")
        .reduce(
            (total, renda) => total + Number(renda.valor),
            0
        );


    // ==========================================
    // 5. ATUALIZAR O HTML
    // ==========================================

    totalRecebidoElemento.textContent =
        formatarMoeda(totalRecebido);

    totalFixoElemento.textContent =
        formatarMoeda(totalFixo);

    totalVariavelElemento.textContent =
        formatarMoeda(totalVariavel);

    const nomeMes = hoje.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
    });

    periodoElemento.textContent = nomeMes;

    console.log("Rendas do mês:", rendasDoMes);


    // RECEBIMENTOS PREVISTOS

    const rendasPrevistas = rendas.filter(renda =>
        renda.status === "previsto"
    );

    const totalPrevisto = rendasPrevistas.reduce(
        (total, renda) => total + Number(renda.valor),
        0
    );

    document.querySelector("#renda-total-previsto").textContent =
        formatarMoeda(totalPrevisto);

    document.querySelector("#renda-estado-previsto").textContent =
        rendasPrevistas.length > 0
            ? `${rendasPrevistas.length} recebimento(s) aguardando.`
            : "Nenhuma previsão cadastrada.";
}


// ==========================================
// 6. SALVAR RECEBIMENTO PREVISTO
// ==========================================

const formularioPrevisto = document.querySelector(
    "#form-renda-prevista"
);

const mensagemPrevista = document.querySelector(
    "#mensagem-renda-prevista"
);

const botaoSalvarPrevisto = document.querySelector(
    "#salvar-renda-prevista"
);

formularioPrevisto.addEventListener("submit", async function (event) {

    event.preventDefault();

    const descricao = document.querySelector("#previsto-descricao").value.trim();
    const tipo = document.querySelector("#previsto-tipo").value;
    const valor = Number(document.querySelector("#previsto-valor").value);
    const data = document.querySelector("#previsto-data").value;

    if (
        !descricao ||
        !["fixa", "variavel"].includes(tipo) ||
        !Number.isFinite(valor) ||
        valor <= 0 ||
        !data
    ) {

        mensagemPrevista.textContent =
            "Preencha os campos corretamente.";

        mensagemPrevista.hidden = false;

        return;
    }

    botaoSalvarPrevisto.disabled = true;

    try {

        const { data: usuarioData, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuarioData.user) {
            window.location.replace("login.html");
            return;
        }

        const { error } = await supabase
            .from("rendas")
            .insert({
                user_id: usuarioData.user.id,
                descricao: descricao,
                tipo: tipo,
                valor: valor,
                data: data,
                status: "previsto",
                data_recebimento: null
            });

        if (error) {

            console.error("Erro ao salvar previsão:", error);

            mensagemPrevista.textContent =
                "Não foi possível salvar a previsão.";

            mensagemPrevista.hidden = false;

            return;
        }

        mensagemPrevista.textContent =
            "Previsão salva com sucesso!";

        mensagemPrevista.hidden = false;

        formularioPrevisto.reset();

        await carregarRendas();

    } catch (erro) {

        console.error("Erro inesperado:", erro);

        mensagemPrevista.textContent =
            "Ocorreu um erro. Tente novamente.";

        mensagemPrevista.hidden = false;

    } finally {

        botaoSalvarPrevisto.disabled = false;

    }
});


// ==========================================
// 7. SALVAR DINHEIRO RECEBIDO
// ==========================================

formulario.addEventListener("submit", async function (event) {

    event.preventDefault();

    const descricao = document.querySelector("#recebido-descricao").value.trim();
    const tipo = document.querySelector("#recebido-tipo").value;
    const valor = Number(document.querySelector("#recebido-valor").value);
    const data = document.querySelector("#recebido-data").value;

    if (
        !descricao ||
        !["fixa", "variavel"].includes(tipo) ||
        !Number.isFinite(valor) ||
        valor <= 0 ||
        !data
    ) {

        mensagem.textContent =
            "Preencha os campos corretamente.";

        mensagem.hidden = false;

        return;
    }

    botaoSalvar.disabled = true;

    try {

        const { data: usuarioData, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuarioData.user) {
            window.location.replace("login.html");
            return;
        }

        const { error } = await supabase
            .from("rendas")
            .insert({
                user_id: usuarioData.user.id,
                descricao: descricao,
                tipo: tipo,
                valor: valor,
                data: data,
                status: "recebido",
                data_recebimento: data
            });

        if (error) {

            console.error("Erro ao salvar renda:", error);

            mensagem.textContent =
                "Não foi possível salvar o recebimento.";

            mensagem.hidden = false;

            return;
        }

        mensagem.textContent =
            "Recebimento salvo com sucesso!";

        mensagem.hidden = false;

        formulario.reset();

        await carregarRendas();

    } catch (erro) {

        console.error("Erro inesperado:", erro);

        mensagem.textContent =
            "Ocorreu um erro. Tente novamente.";

        mensagem.hidden = false;

    } finally {

        botaoSalvar.disabled = false;

    }
});


// ==========================================
// 8. SALÁRIO DIVIDIDO — BASE 6
// ==========================================

const formDividido = document.querySelector(
    "#form-renda-dividida"
);

const botaoDividido = document.querySelector(
    "#renda-dividida-salvar"
);

const totalDividido = document.querySelector(
    "#renda-dividida-total"
);


// ==========================================
// 9. REMOVER AVISOS INTERNOS
// ==========================================

document.querySelector(
    "#renda-dividida .b6-plano-selo"
)?.remove();

document.querySelector(
    "#renda-dividida-aviso"
)?.remove();


// ORIENTAÇÃO AO USUÁRIO

const notaDividida = document.querySelector(
    "#renda-dividida .b6-plano-nota"
);

if (notaDividida) {

    notaDividida.replaceChildren();

    const titulo = document.createElement("strong");

    titulo.textContent =
        "Organize seu salário por datas.";

    const texto = document.createElement("p");

    texto.textContent =
        "Registre cada parte do salário sem cadastrar novamente o valor total.";

    notaDividida.append(titulo, texto);
}


// ==========================================
// 10. MENSAGENS DO FORMULÁRIO
// ==========================================

const mensagemDividida = document.createElement("p");

mensagemDividida.id = "mensagem-renda-dividida";
mensagemDividida.className = "mensagem-formulario";

mensagemDividida.setAttribute("role", "status");

mensagemDividida.hidden = true;

formDividido.appendChild(mensagemDividida);

formDividido.setAttribute(
    "aria-describedby",
    mensagemDividida.id
);

function mostrarMensagemDividida(texto, erro = false) {

    mensagemDividida.textContent = texto;

    mensagemDividida.classList.toggle("erro", erro);
    mensagemDividida.classList.toggle("sucesso", !erro);

    mensagemDividida.hidden = !texto;
}


// ==========================================
// 11. CALCULAR TOTAL AUTOMATICAMENTE
// ==========================================

function calcularTotalDividido() {

    const valor1 = Number(
        document.querySelector("#renda-dividida-valor-1").value
    ) || 0;

    const valor2 = Number(
        document.querySelector("#renda-dividida-valor-2").value
    ) || 0;

    const total = (
        Math.round(valor1 * 100) +
        Math.round(valor2 * 100)
    ) / 100;

    totalDividido.textContent = formatarMoeda(total);
}

formDividido.addEventListener(
    "input",
    calcularTotalDividido
);

calcularTotalDividido();


// ==========================================
// 12. VALIDAR DATAS
// ==========================================

function validarDataDividida(data) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return false;
    }

    const valor = new Date(data);

    return !isNaN(valor.getTime()) &&
        valor.toISOString().slice(0, 10) === data;
}

function hojeRendaDividida() {

    const hoje = new Date();

    return [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, "0"),
        String(hoje.getDate()).padStart(2, "0")
    ].join("-");
}


// ==========================================
// 13. SALVAR OS DOIS RECEBIMENTOS
// ==========================================

let salvandoDividido = false;

formDividido.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (salvandoDividido) return;

    if (!formDividido.reportValidity()) return;

    mostrarMensagemDividida("");


    // INFORMAÇÕES GERAIS

    const descricao = document.querySelector(
        "#renda-dividida-descricao"
    ).value.trim();

    const tipo = document.querySelector(
        "#renda-dividida-tipo"
    ).value;


    // PRIMEIRO PAGAMENTO

    const valor1 = Number(
        document.querySelector("#renda-dividida-valor-1").value
    );

    const data1 = document.querySelector(
        "#renda-dividida-data-1"
    ).value;

    const status1 = document.querySelector(
        "#renda-dividida-status-1"
    ).value;


    // SEGUNDO PAGAMENTO

    const valor2 = Number(
        document.querySelector("#renda-dividida-valor-2").value
    );

    const data2 = document.querySelector(
        "#renda-dividida-data-2"
    ).value;

    const status2 = document.querySelector(
        "#renda-dividida-status-2"
    ).value;


    // VALIDAR INFORMAÇÕES

    if (
        !descricao ||
        descricao.length > 86 ||
        !["fixa", "variavel"].includes(tipo) ||
        !Number.isFinite(valor1) ||
        !Number.isFinite(valor2) ||
        valor1 <= 0 ||
        valor2 <= 0 ||
        Math.abs(valor1 * 100 - Math.round(valor1 * 100)) > 0.0001 ||
        Math.abs(valor2 * 100 - Math.round(valor2 * 100)) > 0.0001 ||
        !validarDataDividida(data1) ||
        !validarDataDividida(data2) ||
        !["recebido", "previsto"].includes(status1) ||
        !["recebido", "previsto"].includes(status2)
    ) {

        mostrarMensagemDividida(
            "Confira os campos e utilize um nome de até 86 caracteres.",
            true
        );

        return;
    }


    // IMPEDIR DATAS IGUAIS

    if (data1 === data2) {

        mostrarMensagemDividida(
            "Escolha datas diferentes para os pagamentos.",
            true
        );

        return;
    }


    // VALIDAR RECEBIMENTOS FUTUROS

    const hoje = hojeRendaDividida();

    if (
        (status1 === "recebido" && data1 > hoje) ||
        (status2 === "recebido" && data2 > hoje)
    ) {

        mostrarMensagemDividida(
            "Pagamentos futuros devem ser registrados como previstos.",
            true
        );

        return;
    }


    // BLOQUEAR ENVIOS REPETIDOS

    salvandoDividido = true;

    botaoDividido.disabled = true;
    botaoDividido.textContent = "Salvando...";

    try {

        // IDENTIFICAR USUÁRIO

        const { data: usuarioData, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuarioData?.user) {

            mostrarMensagemDividida(
                "Entre novamente na sua conta para continuar.",
                true
            );

            return;
        }

        const usuarioId = usuarioData.user.id;


        // ORGANIZAR OS DOIS RECEBIMENTOS

        const recebimentos = [
            {
                user_id: usuarioId,
                descricao: descricao + " — 1ª parte",
                tipo: tipo,
                valor: valor1,
                data: data1,
                status: status1,

                data_recebimento:
                    status1 === "recebido" ? data1 : null
            },
            {
                user_id: usuarioId,
                descricao: descricao + " — 2ª parte",
                tipo: tipo,
                valor: valor2,
                data: data2,
                status: status2,

                data_recebimento:
                    status2 === "recebido" ? data2 : null
            }
        ];


        // SALVAR NA TABELA EXISTENTE DO SUPABASE

        const { error } = await supabase
            .from("rendas")
            .insert(recebimentos);

        if (error) {

            console.error(
                "Erro ao salvar salário dividido:",
                error
            );

            mostrarMensagemDividida(
                "Não foi possível confirmar o cadastro. Confira seus registros antes de tentar novamente.",
                true
            );

            return;
        }


        // LIMPAR FORMULÁRIO

        formDividido.reset();

        calcularTotalDividido();


        // CONFIRMAR CADASTRO

        mostrarMensagemDividida(
            "Os dois pagamentos foram cadastrados com sucesso!"
        );


        // ATUALIZAR HISTÓRICO E INDICADORES

        try {

            await carregarRendas();

        } catch (erroAtualizacao) {

            console.error(erroAtualizacao);

            mostrarMensagemDividida(
                "Pagamentos salvos. Recarregue a página para atualizar seus registros."
            );
        }

    } catch (erro) {

        console.error(erro);

        mostrarMensagemDividida(
            "Confira sua conexão e seus registros antes de tentar novamente.",
            true
        );

    } finally {

        salvandoDividido = false;

        botaoDividido.disabled = false;

        botaoDividido.textContent =
            "Salvar os dois pagamentos";
    }
});


// ==========================================
// 14. HABILITAR FORMULÁRIO E INICIAR
// ==========================================

botaoDividido.disabled = false;

carregarRendas();


// ==========================================
// 15. GRÁFICO DE EVOLUÇÃO DA RENDA
// ==========================================

function mostrarEvolucaoRenda(rendas) {

    const grafico = document.getElementById("renda-grafico-real");

    const mensagemGrafico = document.getElementById("renda-grafico-mensagem");

    const aviso = document.getElementById("renda-evolucao-vazio");

    if (!grafico || !mensagemGrafico || !aviso) return;

    const hoje = new Date();

    const dataHoje = hojeRendaDividida();

    const meses = [];


    // ORGANIZAR OS ÚLTIMOS SEIS MESES

    for (let i = 5; i >= 0; i--) {

        const data = new Date(
            hoje.getFullYear(),
            hoje.getMonth() - i,
            1
        );

        meses.push({

            chave: `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`,

            nome: data.toLocaleDateString("pt-BR", {
                month: "short",
                year: "2-digit"
            }),

            total: 0

        });

    }


    // SOMAR APENAS RECEBIMENTOS CONFIRMADOS

    rendas.forEach(renda => {

        if (renda.status !== "recebido") return;

        const data = renda.data_recebimento || renda.data;

        const valor = Math.round(Number(renda.valor) * 100);

        if (
            !data ||
            !validarDataDividida(data) ||
            data > dataHoje ||
            !Number.isFinite(valor) ||
            valor <= 0
        ) return;

        const mes = meses.find(item =>
            item.chave === data.slice(0, 7)
        );

        if (mes) mes.total += valor;

    });


    // VERIFICAR SE EXISTEM DADOS

    const maior = Math.max(
        ...meses.map(mes => mes.total)
    );

    grafico.replaceChildren();

    grafico.hidden = maior === 0;

    mensagemGrafico.hidden = maior > 0;

    aviso.hidden = maior > 0;

    mensagemGrafico.textContent =
        "Nenhum recebimento registrado nos últimos seis meses.";

    if (maior === 0) return;


    // CONSTRUIR O GRÁFICO

    meses.forEach(mes => {

        const linha = document.createElement("div");

        linha.className = "renda-grafico-linha";

        const nome = document.createElement("small");

        nome.textContent = mes.nome;

        const valor = document.createElement("strong");

        valor.textContent = formatarMoeda(mes.total / 100);

        const trilho = document.createElement("div");

        trilho.className = "renda-grafico-trilho";

        trilho.setAttribute("aria-hidden", "true");

        const barra = document.createElement("div");

        barra.className = "renda-grafico-barra";

        barra.style.width =
            `${mes.total / maior * 100}%`;

        trilho.append(barra);

        linha.append(nome, valor, trilho);

        grafico.append(linha);

    });

}