# Reolink App Card

[English](README.md) · [Deutsch](README.de.md) · **Français**

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nion_zh)

Une carte Lovelace pour Home Assistant qui ressemble à l’app officielle Reolink : direct, interphone, commandes, réglages et lecture des enregistrements de la carte SD dans une seule carte. Conçue pour les caméras Reolink reliées à un **Reolink Home Hub** (p. ex. la série Argus sur batterie) ou **directement à Home Assistant**, via l’[intégration Reolink](https://www.home-assistant.io/integrations/reolink/) officielle. Les **caméras d’autres marques** (p. ex. Tapo, UniFi, Hikvision, ONVIF) fonctionnent aussi : direct, capture, zoom, image dans l’image, interphone si Home Assistant le prend en charge pour la caméra, vos propres boutons et enregistrements depuis un dossier média.

> [!NOTE]
> ⚠️ Cette carte est encore en cours de développement. Certaines fonctions peuvent être inachevées ou présenter des bugs. Si vous rencontrez un problème, merci d’[ouvrir une issue](https://github.com/niondevelop/reolink-app-card/issues) sur GitHub. 🐛

> [!IMPORTANT]
> **Toutes les fonctions avec l’intégration Reolink.** Réglages, sirène, projecteur, détections, réponses rapides et lecture de la carte SD nécessitent des caméras ajoutées à Home Assistant via l’intégration Reolink officielle : par un **Reolink Home Hub** (ou Home Hub Pro) ou **directement**, sans hub. Toute autre entité `camera.*` peut être ajoutée avec `entity:` et obtient le direct et les fonctions générales ; les fonctions propres à Reolink sont masquées. Les caméras reprises d’une autre instance de Home Assistant affichent le direct, mais pas les enregistrements (voir les [limitations connues](README.md#known-limitations), en anglais).

<p>
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/live.png" width="260" alt="Direct">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/playback.png" width="260" alt="Lecture">
  <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/settings.png" width="260" alt="Réglages">
</p>

## Sommaire

- [Fonctions](#fonctions)
- [Installation](#installation)
- [Configuration](#configuration)
- [Développement](#développement)
- [Soutenir](#soutenir)
- [Licence](#licence)

## Fonctions

- **Vrai direct** qui démarre quand la carte est visible et se met en pause après 5 minutes (réglable) ou dès que vous quittez la vue. Le **LIVE** rouge n’apparaît que si la vidéo avance vraiment : « Connexion … » avant la première image, « Figé » si l’image se bloque (appuyer pour reconnecter), aussi sur chaque vignette de la grille.
- **Aperçu économe :** en pause, la carte affiche la dernière image au lieu d’interroger sans cesse la caméra sur batterie.
- **Son :** le bouton haut-parleur sur l’image active ou coupe le son de la caméra. Avec `audio: auto`, le son est activé dès que le direct démarre.
- **Interphone :** parler à travers la caméra directement depuis la carte, avec un bouton combiné et un écran d’appel comme dans l’app Reolink. Nécessite la fonction Labs « Audio bidirectionnel » de Home Assistant (2026.11+), une caméra qui la prend en charge en RTSP et un accès en **HTTPS** ; sinon le bouton est grisé. Un appui sur le combiné démarre l’appel avec le son ; maintenir le **bouton bleu** (le combiné pendant l’appel) pour parler, raccrocher avec le bouton rouge à droite (le son de la caméra est coupé pendant ce temps, pas de larsen), relâcher pour écouter (`talk_mode: open` : micro ouvert pendant tout l’appel). Avec `talk_prepare: true` (aussi par caméra), le direct s’ouvre avec un canal de parole muet et l’interphone démarre aussitôt.
- **Sonnette :** pour une sonnette Reolink ou une caméra utilisée comme sonnette (option `doorbell`) : un écran d’appel avec Refuser et Répondre apparaît ; Répondre lance l’interphone. **Réponse rapide** diffuse un des messages enregistrés dans la sonnette (ceux de l’app Reolink) sans décrocher.
- **Orientation (PTZ) :** croix directionnelle, zoom et positions enregistrées pour les caméras motorisées. Sur une TrackMix sans boutons de zoom, + et − pilotent l’entité de zoom optique. `ptz_speed` (de `1` à `64`) règle la vitesse, pour toute la carte ou par caméra.
- **Ouverture depuis une notification :** `?rac=live&rac_cam=<caméra>` ouvre le direct, `?rac=event&rac_cam=<caméra>&rac_t=<horodatage>` lit l’enregistrement correspondant (voir la [documentation en anglais](README.md#open-from-a-notification), avec un exemple complet d’automatisation d’alarme).
- **Barre de commandes comme dans l’app Reolink :** parler, sirène, projecteur, enregistrement, capture et qualité (fluide, équilibrée, nette), mémorisée sur chaque appareil.
- **Caméras d’autres marques :** toute autre entité caméra (p. ex. Tapo, Unifi) s’ajoute avec `entity:` : direct, capture, zoom, conversation si la caméra le permet et vos propres boutons ; les fonctions propres à Reolink sont masquées.
- **Votre propre panneau de commande :** afficher ou masquer les boutons intégrés, les ordonner et ajouter vos propres boutons, p. ex. une gâche électrique ou l’éclairage de la terrasse (option `buttons`, pour toute la carte ou par caméra, aussi dans l’éditeur visuel — voir la [documentation en anglais](README.md#control-panel)).
- **Sélecteur de mode :** mode scène du hub (désarmé / maison / absent) ou votre propre mode (`mode_entity`), plus l’occupation de la carte SD (de la caméra choisie si elle a sa propre carte, sinon du hub, avec un avertissement si elle est presque pleine) — avec deux blueprints prêts à importer pour les notifications et le changement de mode automatique (voir la [documentation en anglais](README.md#camera-mode-and-blueprints)).
- **Bascule automatique** vers la caméra qui détecte une personne, un véhicule ou un animal. Avec `detections`, vous choisissez les détections prises en compte, p. ex. seulement les personnes à l’entrée : les véhicules n’y déclenchent alors ni alerte, ni bascule, et n’apparaissent pas dans sa liste d’événements.
- **Écrans larges :** sur une carte large, le direct continue et un panneau latéral s'affiche à côté (droite ou gauche, option `layout` ; ou tout en bas). Il montre les **événements** – un appui lit l'enregistrement dans l'image. Les **réglages** s'ouvrent dans leur propre panneau, seulement sur demande. Le panneau se replie et se rouvre via la poignée au bord de l'image (option `panel` : `events`, `settings` ou `none`).
- **Vue en grille** de toutes les caméras, **zoom numérique**, **réglages groupés**, **lecture** avec chronologie de 24 heures (zoom de la journée jusqu’aux minutes avec la molette ou deux doigts, glisser pour se déplacer ; `playback_badge: false` masque l’heure du clip dans l’image), filtres et choix de la résolution **Basse / Haute** (mémorisé sur chaque appareil, indépendamment de la qualité du direct).
- **Mode confidentialité :** si une caméra a un mode confidentialité (p. ex. E1), un bouton du panneau de commande l’active et le désactive. Tant qu’il est actif, la carte ne charge ni direct ni instantané et affiche un message avec **Désactiver** ; ensuite le direct redémarre tout seul.
- **Format d’image :** `aspect_ratio: auto` (pour la carte ou par caméra) reprend le format de la caméra, p. ex. 4:3 sur toute la largeur sans bandes noires ; ou un format fixe comme `4:3`.
- **Alertes batterie** et **éditeur visuel** qui détecte les caméras automatiquement. La sélection des caméras, la bascule Direct / Lecture, le panneau de commande et les réglages peuvent être masqués (`show_camera_tabs`, `show_live_playback`, `show_controls`, `show_settings`), ainsi que la ligne de mode (`show_mode`).
- **Suggestions de carte :** via *Ajouter au tableau de bord* sur une caméra Reolink (ou le hub), la carte apparaît dans les suggestions de la communauté, déjà configurée.
- **Anglais, allemand, français, croate, polonais et slovène,** selon la langue de Home Assistant (option `language: fr` pour forcer le français).

## Installation

[![Ouvrir dans le Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

1. Ouvrir **Paramètres → Marketplace** (à partir de Home Assistant 2026.11 ; avant, dans **HACS**)
2. Rechercher « Reolink App Card » et **Installer**
3. Recharger le navigateur

La carte fait partie du catalogue par défaut du Marketplace / de HACS : aucun dépôt personnalisé n’est nécessaire. Si vous l’aviez ajoutée comme dépôt personnalisé, vous pouvez supprimer cette entrée ; la carte installée reste.

## Configuration

```yaml
type: custom:reolink-app-card
language: fr
cameras:
  - name: Entrée
    entity: camera.entree_fluent
```

Toutes les options sont décrites dans la [documentation en anglais](README.md#card-options) ; les noms des options sont identiques.

## Développement

Le code source se trouve dans `src/` et est assemblé dans `dist/` avec esbuild ; des tests unitaires et de navigateur sont fournis. Voir [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

**Aider à tester :** chaque pull request fournit un fichier de test prêt à l’emploi, à essayer dans votre Home Assistant à côté de la version stable, avec retour en un geste. Voir [TESTING.md](TESTING.md) (en anglais).

## Soutenir

Si la carte vous plaît, vous pouvez m’offrir un café. Merci !

<a href="https://buymeacoffee.com/nion_zh"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=nion_zh&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" height="40" alt="Buy me a coffee"></a>

## Licence

MIT
