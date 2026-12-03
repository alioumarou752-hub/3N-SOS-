
document.addEventListener("DOMContentLoaded", async function () {
  const client = window.supabaseClient;
  const list = document.getElementById("ordersList");
  const refreshBtn = document.getElementById("refreshBtn");

  // Supprimer les anciens onglets :
  // Disponibles / Mes commandes / Toutes
  document.querySelectorAll(".tab").forEach(tab => {
    tab.remove();
  });

  const tabsContainer = document.querySelector(".tabs");
  if (tabsContainer) tabsContainer.remove();

  function showMessage(message) {
    if (!list) return;

    list.innerHTML = "";
    const box = document.createElement("div");
    box.className = "message";
    box.textContent = message;
    list.appendChild(box);
  }

  if (!list) return;

  if (!client) {
    showMessage("Connexion au serveur indisponible.");
    return;
  }

  // Vérifier la connexion du livreur
  const { data: authData, error: authError } =
    await client.auth.getUser();

  if (authError || !authData.user) {
    window.location.href = "connexion.html";
    return;
  }

  const currentUser = authData.user;

  // Vérifier que le compte livreur est approuvé
  const { data: driver, error: driverError } = await client
    .from("driver_profiles")
    .select("status")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (driverError || !driver || driver.status !== "approved") {
    showMessage(
      "Votre compte livreur n'est pas encore autorisé à consulter les commandes."
    );
    return;
  }

  function formatDate(value) {
    if (!value) return "Non renseignée";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date indisponible";
    }

    return date.toLocaleString("fr-FR", {
      dateStyle: "short",
      timeStyle: "short"
    });
  }

  function addDetail(container, label, value) {
    const block = document.createElement("div");
    block.className = "detail";

    const small = document.createElement("small");
    small.textContent = label;

    const strong = document.createElement("strong");
    strong.textContent =
      value !== null && value !== undefined && value !== ""
        ? String(value)
        : "Non renseigné";

    block.append(small, strong);
    container.appendChild(block);
  }

  function getStatusLabel(status) {
    const labels = {
      pending: "En attente",
      assigned: "Attribuée",
      accepted: "Attribuée",
      in_delivery: "En livraison",
      delivered: "Livrée",
      cancelled: "Annulée"
    };

    return labels[status] || status || "Statut inconnu";
  }

  function createOrderCard(order) {
    const card = document.createElement("article");
    card.className = "order";

    // En-tête de la commande
    const head = document.createElement("div");
    head.className = "order-head";

    const number = document.createElement("span");
    number.className = "order-number";
    number.textContent = "Commande #" + String(order.id).slice(0, 8);

    const status = document.createElement("span");
    status.className = "status";
    status.textContent = getStatusLabel(order.status);

    head.append(number, status);

    // Informations du client et de la livraison
    const details = document.createElement("div");
    details.className = "details";

    addDetail(details, "Nom du client", order.customer_name);
    addDetail(details, "Téléphone", order.customer_phone);
    addDetail(details, "Quartier", order.district);
    addDetail(details, "Adresse de livraison", order.delivery_address);
    addDetail(details, "Format de bouteille", order.gas_size);
    addDetail(details, "Quantité", order.quantity);
    addDetail(details, "Date de commande", formatDate(order.created_at));

    card.append(head, details);

    // Précisions éventuelles
    if (order.notes) {
      const notes = document.createElement("p");
      notes.className = "notes";
      notes.textContent = "Précisions : " + order.notes;
      card.appendChild(notes);
    }

    // Actions
    const actions = document.createElement("div");
    actions.className = "actions";

    // Bouton d'appel du client
    if (order.customer_phone) {
      const callBtn = document.createElement("a");
      callBtn.className = "action call";
      callBtn.href =
        "tel:" + String(order.customer_phone).replace(/[^\d+]/g, "");
      callBtn.textContent = "📞 Appeler le client";
      actions.appendChild(callBtn);
    }

    // Accéder au suivi de sa livraison
    if (
      order.status === "assigned" ||
      order.status === "accepted" ||
      order.status === "in_delivery"
    ) {
      const viewBtn = document.createElement("a");
      viewBtn.className = "action view";
      viewBtn.href = "livraison.html";
      viewBtn.textContent = "Voir ma livraison";
      actions.appendChild(viewBtn);
    }

    if (actions.children.length > 0) {
      card.appendChild(actions);
    }

    return card;
  }

  async function loadOrders() {
    showMessage("Chargement de vos commandes...");

    if (refreshBtn) {
      refreshBtn.disabled = true;
    }

    // Ne récupérer que les commandes attribuées à ce livreur.
    // La politique RLS de Supabase applique également cette restriction.
    const { data, error } = await client
      .from("delivery_orders")
      .select(
        "id,customer_name,customer_phone,delivery_address,district,gas_size,quantity,notes,status,assigned_driver_id,created_at"
      )
      .eq("assigned_driver_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (refreshBtn) {
      refreshBtn.disabled = false;
    }

    if (error) {
      console.error("Erreur de chargement :", error);
      showMessage(
        "Impossible de charger vos commandes. " + error.message
      );
      return;
    }

    list.innerHTML = "";

    const orders = data || [];

    if (orders.length === 0) {
      showMessage(
        "Vous n'avez aucune commande attribuée pour le moment. Les nouvelles commandes apparaîtront ici dès que l'administrateur vous les attribuera."
      );
      return;
    }

    orders.forEach(order => {
      list.appendChild(createOrderCard(order));
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadOrders);
  }

  await loadOrders();
});
