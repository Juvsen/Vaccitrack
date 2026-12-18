
/*
 * VACCITrack
 * Gestion principale de l'interface
 */

// Attendre le chargement complet du HTML
document.addEventListener("DOMContentLoaded", () => {

    // Récupération des éléments de navigation
    const liensNavigation = document.querySelectorAll(".nav-link");

    // Récupération de toutes les pages
    const pages = document.querySelectorAll(".page");

    // Récupération du titre principal
    const titrePage = document.querySelector("#page-title");

    // Affichage de la date actuelle
    const dateElement = document.querySelector("#current-date");

    const dateActuelle = new Date();

    dateElement.textContent = dateActuelle.toLocaleDateString(
        "fr-FR",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );


    // Fonction de navigation
    function afficherPage(nomPage) {

        // Masquer toutes les pages
        pages.forEach(page => {
            page.classList.remove("active");
        });

        // Désactiver tous les liens
        liensNavigation.forEach(lien => {
            lien.classList.remove("active");
        });

        // Afficher la page demandée
        const pageDemandee = document.getElementById(nomPage);

        if (!pageDemandee) {
            return;
        }

        pageDemandee.classList.add("active");

        // Activer le lien correspondant
        const lienActif = document.querySelector(
            `.nav-link[data-page="${nomPage}"]`
        );

        if (lienActif) {
            lienActif.classList.add("active");
        }

        // Modifier le titre de la page
        titrePage.textContent = lienActif
            ? lienActif.textContent.trim()
            : "Tableau de bord";

    }


    // Écoute des clics sur le menu
    liensNavigation.forEach(lien => {

        lien.addEventListener("click", () => {

            const nomPage = lien.dataset.page;

            afficherPage(nomPage);

        });

    });


    // Boutons permettant d'accéder à une autre page
    document.querySelectorAll("[data-page]:not(.nav-link)")
        .forEach(bouton => {

            bouton.addEventListener("click", () => {

                afficherPage(bouton.dataset.page);

            });

        });


    console.log("VacciTrack : interface initialisée.");

});
