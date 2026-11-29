const gallery = document.querySelector("#standard-packages");
const template = document.querySelector("#card").content;
const status = document.querySelector("#status");
const marks = new Map();

const community = globalThis.shtukCommunity ?? [];
const communityCard = document.querySelector("#community-card").content;
document.querySelector("#community-empty").hidden = community.length > 0;
document.querySelector("#community-packages").replaceChildren(...community.map((pkg) => {
  const node = communityCard.cloneNode(true);
  node.querySelector(".ttl").textContent = `${pkg.title} · v${pkg.version}`;
  node.querySelector(".sub").textContent = pkg.description;
  node.querySelector(".community-author").textContent = `Автор · ${pkg.author}`;
  node.querySelector("code").textContent = `shtuk install '${pkg.source}'`;
  return node;
}));

function card(pkg) {
  const node = template.cloneNode(true);
  const title = node.querySelector(".ttl");
  const description = node.querySelector(".sub");
  const icon = node.querySelector(".package-icon");
  const installed = node.querySelector(".installed");
  const field = node.querySelector(".project-path");
  const input = field.querySelector("input");
  const button = node.querySelector("button");
  const cancel = node.querySelector(".cancel");
  const redeploy = node.querySelector(".redeploy");
  const feedback = node.querySelector(".feedback");
  const blueprint = pkg.kind === "blueprint";
  title.textContent = pkg.title;
  description.textContent = pkg.description;
  description.hidden = !pkg.description;
  icon.style.maskImage = `url("${pkg.icon || "../icon.svg"}")`;
  node.querySelector(".kind").textContent = blueprint ? "Шаблон проекта" : "Пакет";
  button.textContent = blueprint ? "Создать проект" : "Установить";
  function mark(isInstalled, command) {
    installed.hidden = !isInstalled;
    redeploy.hidden = command === undefined;
    redeploy.querySelector("code").textContent = command ?? "";
    button.hidden = !redeploy.hidden || (isInstalled && !blueprint);
  }
  mark(pkg.installed, pkg.redeploy);
  marks.set(pkg.id, mark);
  input.value = `/${pkg.id.replace(/^blueprint-/, "")}/`;
  input.onkeydown = (event) => {
    if (event.key === "Enter") button.click();
  };
  cancel.onclick = () => {
    field.hidden = cancel.hidden = true;
    feedback.textContent = "";
    button.focus();
  };

  button.onclick = async () => {
    if (blueprint && field.hidden) {
      field.hidden = cancel.hidden = false;
      input.focus();
      input.select();
      return;
    }
    button.disabled = cancel.disabled = input.disabled = true;
    feedback.textContent = blueprint ? "Создаём проект…" : "Устанавливаем пакет…";
    try {
      const result = blueprint
        ? await shtuk.call("project.create", { blueprint: pkg.id, at: input.value.trim(), defaults: true })
        : await shtuk.call("packages.install", { id: pkg.id });
      field.hidden = cancel.hidden = true;
      if (!blueprint) mark(true);
      for (const id of result.installed) marks.get(id)?.(true);
      feedback.textContent = blueprint ? "Проект создан." : "";
      if (blueprint && result.path) shtuk.open(result.path);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      button.disabled = cancel.disabled = input.disabled = false;
    }
  };
  return node;
}

async function draw() {
  try {
    const packages = await shtuk.call("gallery.list");
    if (!marks.size) gallery.replaceChildren(...packages.map(card));
    else for (const pkg of packages) marks.get(pkg.id)?.(pkg.installed, pkg.redeploy);
    status.textContent = packages.length ? "" : "В галерее пока нет пакетов.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    shtuk.ready();
  }
}

shtuk.on("changed", draw);
draw();
