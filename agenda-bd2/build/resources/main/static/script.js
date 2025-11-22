function formatarHorario(horarioISO) {
    const data = new Date(horarioISO);
    return data.toLocaleString("pt-BR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}


// ==========================
//  LISTAR COMPROMISSOS
// ==========================

async function carregarCompromissos() {
    const container = document.getElementById('lista-compromissos');
    container.innerHTML = "<p>Carregando...</p>";

    try {
        const resposta = await fetch("http://localhost:8080/compromissos");

        if (!resposta.ok) {
            throw new Error("Erro ao acessar API: " + resposta.status);
        }

        const compromissos = await resposta.json();

        container.innerHTML = ""; // limpar

        if (compromissos.length === 0) {
            container.innerHTML = "<p>Nenhum compromisso encontrado.</p>";
            return;
        }

    // ordenar por data/hora antes de mostrar
        compromissos.sort((a, b) => new Date(a.horario) - new Date(b.horario));

        compromissos.forEach(comp => {

            const card = document.createElement("div");
            card.className = "card";

            const horarioFormatado = formatarHorario(comp.horario);

            const pessoas = comp.pessoasEnvolvidas && comp.pessoasEnvolvidas.length > 0
                ? comp.pessoasEnvolvidas.join(", ")
                : "Nenhuma";

            card.innerHTML = `
                <p><strong>ID:</strong> ${comp.id}</p>
                <p><strong>Horário:</strong> ${horarioFormatado}</p>
                <p><strong>Título:</strong> ${comp.titulo}</p>
                <p><strong>Descrição:</strong> ${comp.descricao}</p>
                <p><strong>Pessoas Envolvidas:</strong> ${pessoas}</p>

                <button class="btn btn-success" onclick="editar('${comp.id}')">✏️ Editar</button>
                <button class="btn btn-success" onclick="editarPessoas('${comp.id}')">👥 Pessoas</button>

                <button class="btn btn-danger" onclick="excluirCompromisso('${comp.id}', '${(comp.titulo ?? "").replace(/'/g, "\\'")}')">🗑️ Excluir</button>
            `;
            container.appendChild(card);
        });

    } catch (erro) {
        container.innerHTML = `<p style="color:red">Erro: ${erro.message}</p>`;
    }
}

// Carregar imediatamente ao iniciar
if (document.location.pathname.includes("index.html")) {
    carregarCompromissos();
}

// ==========================
//  ADICIONAR COMPROMISSO
// ==========================
const form = document.getElementById("form-adicionar");

if (form) {
    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const titulo = document.getElementById("titulo").value.trim();
        const descricao = document.getElementById("descricao").value.trim();
        const horario = document.getElementById("horario").value;
        const pessoasStr = document.getElementById("pessoas").value.trim();

        const pessoas = pessoasStr
            ? pessoasStr.split(",").map(p => p.trim())
            : [];

        const novoCompromisso = {
            titulo,
            descricao,
            horario,
            pessoasEnvolvidas: pessoas
        };

        const mensagem = document.getElementById("mensagem");
        mensagem.innerHTML = "Enviando...";

        try {
            const resposta = await fetch("http://localhost:8080/compromissos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(novoCompromisso)
            });

            if (!resposta.ok) {
                throw new Error("Erro ao salvar: " + resposta.status);
            }

            mensagem.style.color = "green";
            mensagem.innerHTML = "Compromisso criado com sucesso!";
            form.reset();
/*            setTimeout(() => {
                window.location.href = "index.html";
            }, 800); // pequeno delay opcional
*/
        } catch (erro) {
            mensagem.style.color = "red";
            mensagem.innerHTML = "Erro: " + erro.message;
        }
    });
}

// ==========================
//  EXCLUIR COMPROMISSO
// ==========================

async function excluirCompromisso(id, titulo) {
//    const confirmar = confirm("Tem certeza que deseja excluir este compromisso?");
    const confirmar = confirm(`Tem certeza que deseja excluir o compromisso:\n\n"${titulo}" ?`);

    if (!confirmar) return;

    try {
        const resposta = await fetch(`http://localhost:8080/compromissos?compromissoId=${id}`, {
            method: "DELETE"
        });

        if (!resposta.ok) {
            throw new Error("Erro ao excluir: " + resposta.status);
        }

        alert("Compromisso excluído com sucesso!");
        carregarCompromissos(); // recarrega a lista automaticamente

    } catch (erro) {
        alert("Erro: " + erro.message);
    }
}

// ==========================
//  EDITAR COMPROMISSO
// ==========================
if (document.location.pathname.includes("editar.html")) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    fetch("http://localhost:8080/compromissos")
        .then(r => r.json())
        .then(lista => {
            const comp = lista.find(c => c.id === id);

            if (!comp) {
                document.getElementById("msg-editar").textContent =
                    "Compromisso não encontrado.";
                return;
            }

            document.getElementById("edit-id").value = comp.id;
            document.getElementById("edit-titulo").value = comp.titulo;
            document.getElementById("edit-descricao").value = comp.descricao;
        });

    document.getElementById("form-editar").addEventListener("submit", async e => {
        e.preventDefault();

        const novoTitulo = document.getElementById("edit-titulo").value;
        const novaDescricao = document.getElementById("edit-descricao").value;

        await fetch(`http://localhost:8080/compromissos/titulo?compromissoId=${id}&novoTitulo=${encodeURIComponent(novoTitulo)}`, {
            method: "PATCH",
        });

        await fetch(`http://localhost:8080/compromissos/descricao?compromissoId=${id}&novaDescricao=${encodeURIComponent(novaDescricao)}`, {
            method: "PATCH",
        });

        window.location.href = "index.html";
    });
}

//  EDITAR PESSOAS DO COMPROMISSO
if (document.location.pathname.includes("pessoas.html")) {

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    const listaEl = document.getElementById("lista-pessoas");
    const inputNova = document.getElementById("nova-pessoa");
    const btnAdd = document.getElementById("btn-add");
    const btnSalvar = document.getElementById("btn-salvar");

    let pessoasAtuais = [];

    // --- Carregar dados do compromisso ---
    fetch(`http://localhost:8080/compromissos/${id}`)
        .then(r => r.json())
        .then(comp => {
            pessoasAtuais = comp.pessoasEnvolvidas ?? [];
            atualizarLista();
        })
        .catch(() => {
            document.getElementById("msg-pessoas").textContent =
                "Erro ao carregar dados.";
        });

    // --- Renderiza lista visual ---
    function atualizarLista() {
        listaEl.innerHTML = "";

        pessoasAtuais.forEach(pessoa => {
            const li = document.createElement("li");
            li.innerHTML = `
                <span>${pessoa}</span>
                <button class="btn-remove" data-pessoa="${pessoa}">🗑️</button>
            `;
            listaEl.appendChild(li);
        });
    }

    // --- Adicionar nova pessoa ---
    btnAdd.addEventListener("click", () => {
        const nome = inputNova.value.trim();
        if (nome.length === 0) return;

        if (!pessoasAtuais.includes(nome)) {
            pessoasAtuais.push(nome);
            atualizarLista();
        }

        inputNova.value = "";
    });

    // --- Remover pessoa ---
    listaEl.addEventListener("click", (e) => {
        if (e.target.classList.contains("btn-remove")) {
            const nome = e.target.dataset.pessoa;
            pessoasAtuais = pessoasAtuais.filter(p => p !== nome);
            atualizarLista();
        }
    });

    // --- Salvar alterações ---
    btnSalvar.addEventListener("click", async () => {

        // Buscar lista original da API
        const res = await fetch(`http://localhost:8080/compromissos/${id}`);
        const comp = await res.json();

        const antigas = comp.pessoasEnvolvidas ?? [];

        // Diferenças
        const adicionadas = pessoasAtuais.filter(p => !antigas.includes(p));
        const removidas = antigas.filter(p => !pessoasAtuais.includes(p));

        // Aplicar mudanças
        for (const nova of adicionadas) {
            await fetch(`http://localhost:8080/compromissos/pessoa?compromissoId=${id}&nomePessoa=${encodeURIComponent(nova)}`, {
                method: "PATCH"
            });
        }

        for (const rem of removidas) {
            await fetch(`http://localhost:8080/compromissos/remove-pessoa?compromissoId=${id}&nomePessoa=${encodeURIComponent(rem)}`, {
                method: "PATCH"
            });
        }

        window.location.href = "index.html";
    });
}


// ==========================
//  REMOVER PESSOAS
// ==========================
if (document.location.pathname.endsWith("remover-pessoa.html")) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    fetch(`http://localhost:8080/compromissos/${id}`)
    .then(r => r.json())
    .then(comp => {
        document.getElementById("remover-id").value = comp.id;

        const select = document.getElementById("remover-select");
        comp.pessoasEnvolvidas.forEach(p => {
            const opt = document.createElement("option");
            opt.value = p;
            opt.textContent = p;
            select.appendChild(opt);
        });
    });

    document.getElementById("form-remover-pessoa").addEventListener("submit", async e => {
        e.preventDefault();

        const pessoa = document.getElementById("remover-select").value;

        const req = await fetch(`http://localhost:8080/compromissos/${id}`);
        const comp = await req.json();

        const novaLista = comp.pessoasEnvolvidas.filter(p => p !== pessoa);

        await fetch(`http://localhost:8080/compromissos/${id}`, {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({ pessoasEnvolvidas: novaLista })
        });

        window.location.href = "index.html";
    });
}

// =========================================
//  CALENDÁRIO DE COMPROMISSOS
// =========================================

if (document.location.pathname.includes("calendario.html")) {

    const corpo = document.getElementById("calendario-corpo");
    const tituloMes = document.getElementById("mes-ano");

    let atual = new Date();

    function carregarCalendario() {
        corpo.innerHTML = "";

        const ano = atual.getFullYear();
        const mes = atual.getMonth();

        const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
        const ultimoDia = new Date(ano, mes + 1, 0).getDate();

        tituloMes.textContent = atual.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric"
        });

        let linha = document.createElement("tr");

        // vazio antes do primeiro dia
        for (let i = 0; i < primeiroDiaSemana; i++) {
            linha.appendChild(document.createElement("td"));
        }

        for (let dia = 1; dia <= ultimoDia; dia++) {

            if (linha.children.length === 7) {
                corpo.appendChild(linha);
                linha = document.createElement("tr");
            }

            const celula = document.createElement("td");
            celula.dataset.day = dia;
            celula.innerHTML = `<strong>${dia}</strong>`;
            linha.appendChild(celula);
        }

        corpo.appendChild(linha);

        carregarCompromissos(ano, mes);
    }

    function carregarCompromissos(ano, mes) {

        fetch("http://localhost:8080/compromissos")
            .then(r => r.json())
            .then(lista => {
                lista.forEach(c => {
                    const data = new Date(c.horario);

                    if (data.getMonth() === mes && data.getFullYear() === ano) {
                        const dia = data.getDate();
                        const celula = document.querySelector(`td[data-day="${dia}"]`);

                        if (!celula) return;

                        const item = document.createElement("div");
                        item.className = "evento";
                        item.textContent =
                            `${data.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"})} - ${c.titulo}`;

                        item.onclick = () => abrirDetalhes(c);
                    
                        celula.appendChild(item);
                    }
                });
            })
            .catch(err => console.error("Erro ao carregar compromissos:", err));
    }

    // botões mes anterior e próximo
    document.getElementById("prev-mes").onclick = () => {
        atual.setMonth(atual.getMonth() - 1);
        carregarCalendario();
    };

    document.getElementById("next-mes").onclick = () => {
        atual.setMonth(atual.getMonth() + 1);
        carregarCalendario();
    };

    carregarCalendario();
}

// ============================
// DETALHES DO COMPROMISSO
// ============================
function abrirDetalhes(c) {

    const pessoas = c.pessoasEnvolvidas?.length
        ? c.pessoasEnvolvidas.join(", ")
        : "Nenhuma pessoa cadastrada";

    const dataHora = new Date(c.horario).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    });

    const modal = document.createElement("div");
    modal.className = "modal-overlay";

    modal.innerHTML = `
        <div class="modal">
            <h2>${c.titulo}</h2>

            <p><strong>Data/Hora:</strong> ${dataHora}</p>

            <p><strong>Descrição:</strong><br>${c.descricao}</p>

            <p><strong>Pessoas envolvidas:</strong><br>${pessoas}</p>

            <button class="btn-fechar">Fechar</button>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector(".btn-fechar").onclick = () => modal.remove();
    modal.onclick = e => {
        if (e.target === modal) modal.remove();
    };
}


//Edita o compromisso
function editar(id) {
    window.location.href = `editar.html?id=${id}`;
}

//Edita as pessoas do compromisso
function editarPessoas(id) {
    window.location.href = `pessoas.html?id=${id}`;
}
