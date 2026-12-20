
document.addEventListener("DOMContentLoaded", async function () {
  const client = window.supabaseClient;
  const container = document.getElementById("deliveryContainer");

  function message(text) {
    container.innerHTML = "";

    const box = document.createElement("div");
    box.className = "message";
    box.textContent = text;

    container.appendChild(box);
  }

  if (!container) return;

  if (!client) {
    message("Connexion au serveur indisponible.");
    return;
  }

  // Vérification de la connexion
  const { data: authData, error: authError } =
    await client.auth.getUser();

  if (authError || !authData.user) {
    window.location.href = "connexion.html";
    return;
  }

  const user = authData.user;

  // Vérification du compte livreur
  const { data: driver, error: driverError } = await client
    .from("driver_profiles")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (driverError || !driver || driver.status !== "approved") {
    message("Votre compte livreur n'est pas autorisé.");
    return;
  }

  function formatValue(value) {
    return value !== null && value !== undefined && value !== ""
      ? String(value)
      : "Non renseigné";
  }

  async function loadDelivery() {
    message("Recherche de votre livraison...");

    const { data: orders, error } = await client
      .from("delivery_orders")
      .select(
        "id,customer_name,customer_phone,delivery_address,district,gas_size,quantity,notes,status,created_at"
      )
      .eq("assigned_driver_id", user.id)
      .in("status", ["accepted", "in_delivery"])
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      console.error(error);
      message("Impossible de charger votre livraison : " + error.message);
      return;
    }

    if (!orders || orders.length === 0) {
      message(
        "Vous n'avez aucune livraison en cours. Vos prochaines missions attribuées apparaîtront dans Mes commandes."
      );
      return;
    }

    renderDelivery(orders[0]);
  }

  function addItem(grid, label, value) {
    const item = document.createElement("div");
    item.className = "item";

    const small = document.createElement("small");
    small.textContent = label;

    const strong = document.createElement("strong");
    strong.textContent = formatValue(value);

    item.append(small, strong);
    grid.appendChild(item);
  }

  function renderDelivery(order) {
    container.innerHTML = "";

    const card = document.createElement("section");
    card.className = "card";

    const status = document.createElement("span");
    status.className =
      "status" +
      (order.status === "in_delivery" ? " active" : "");

    status.textContent =
      order.status === "accepted"
        ? "Commande attribuée"
        : "Livraison en cours";

    const heading = document.createElement("h2");
    heading.textContent =
      "Commande #" + String(order.id).slice(0, 8);

    const grid = document.createElement("div");
    grid.className = "grid";

    addItem(grid, "Nom du client", order.customer_name);
    addItem(grid, "Téléphone", order.customer_phone);
    addItem(grid, "Quartier", order.district);
    addItem(grid, "Adresse", order.delivery_address);
    addItem(grid, "Format de bouteille", order.gas_size);
    addItem(grid, "Quantité", order.quantity);

    card.append(status, heading, grid);

    if (order.notes) {
      const note = document.createElement("p");
      note.className = "notice";
      note.textContent =
        "Instructions du client : " + order.notes;

      card.appendChild(note);
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    // Appeler le client
    if (order.customer_phone) {
      const phone = document.createElement("a");
      phone.className = "btn secondary";
      phone.href =
        "tel:" + String(order.customer_phone).replace(/[^\d+]/g, "");
      phone.textContent = "📞 Appeler le client";

      actions.appendChild(phone);
    }

    // Voir l'adresse sur Google Maps
    if (order.delivery_address || order.district) {
      const addressLink = document.createElement("a");

      const address = [
        order.delivery_address,
        order.district,
        "Niger"
      ].filter(Boolean).join(" ");

      addressLink.className = "btn secondary";
      addressLink.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(address);
      addressLink.target = "_blank";
      addressLink.rel = "noopener";
      addressLink.textContent = "📍 Voir l'adresse sur la carte";

      actions.appendChild(addressLink);
    }

    // Démarrer ou terminer la livraison
    const actionBtn = document.createElement("button");
    actionBtn.className = "btn primary";
    actionBtn.type = "button";

    const isStarting = order.status === "accepted";

    actionBtn.textContent = isStarting
      ? "Démarrer la livraison"
      : "Confirmer la livraison";

    actionBtn.addEventListener("click", async function () {
      const confirmation = isStarting
        ? "Voulez-vous vraiment démarrer cette livraison ?"
        : "Confirmez-vous que le client a bien reçu sa commande ?";

      if (!window.confirm(confirmation)) return;

      actionBtn.disabled = true;
      actionBtn.textContent = "Traitement en cours...";

      const functionName = isStarting
        ? "start_delivery"
        : "complete_delivery";

      const { error } = await client.rpc(functionName, {
        p_order_id: order.id
      });

      if (error) {
        console.error(error);

        alert("Action impossible : " + error.message);

        actionBtn.disabled = false;
        actionBtn.textContent = isStarting
          ? "Démarrer la livraison"
          : "Confirmer la livraison";

        return;
      }

      if (isStarting) {
        alert("Votre livraison a bien démarré !");
        await loadDelivery();
      } else {
        message(
          "Livraison terminée avec succès ! Votre disponibilité a été réactivée. Vous pouvez retourner au tableau de bord."
        );
      }
    });

    actions.appendChild(actionBtn);
    card.appendChild(actions);
    container.appendChild(card);
  }

  await loadDelivery();
});
