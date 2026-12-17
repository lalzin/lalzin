/**
 * Chaînes d'interface (titres de sections, boutons, labels).
 * Le contenu « data » (sorties, liens…) vit dans content.ts ;
 * ici, uniquement l'habillage textuel, traduit FR / EN.
 */
import type { BaseLang } from './locales';

export const ui = {
  fr: {
    nav: {
      home: 'Accueil',
      about: 'Bio',
      discography: 'Sorties',
      video: 'Vidéo',
      live: 'Live',
      socials: 'Réseaux',
      merch: 'Boutique',
      contact: 'Booking',
      links: 'Liens',
      plugins: 'Plugins',
    },
    hero: { listen: 'Écouter', booking: 'Booking', loading: 'Chargement de la boule disco…' },
    about: { eyebrow: "L'artiste", title: 'Le groove à l’état pur' },
    discography: {
      eyebrow: 'Discographie',
      title: 'Sorties & Remixes',
      subtitle: 'Clique sur une pochette pour écouter.',
      featured: 'À la une',
      presave: 'Bientôt',
    },
    video: { eyebrow: 'Vidéo', watch: 'Lancer le clip', youtube: 'Voir sur YouTube', notice: 'La vidéo est lue depuis YouTube' },
    live: {
      eyebrow: 'Live',
      title: 'Prochaines dates',
      soon: 'Dates bientôt annoncées',
      soonText: 'Les prochains événements arrivent très vite. Pour une date ou un booking, c’est juste en dessous.',
      book: 'Réserver une date',
      tickets: 'Billets',
    },
    socials: { eyebrow: 'Réseaux', title: 'Suis le groove', subtitle: 'Sur toutes les plateformes.' },
    merch: {
      eyebrow: 'Boutique',
      title: 'Merch',
      subtitle: 'T-shirts, vinyles & goodies, bientôt disponibles.',
      soon: 'Bientôt',
      soonBtn: 'Bientôt disponible',
      visit: 'Visiter la boutique',
      comingSoon: 'Boutique bientôt disponible',
      comingSoonText: 'Le merch officiel LALZIN arrive très vite : t-shirts, vinyles & goodies. Reste connecté.',
    },
    contact: {
      eyebrow: 'Contact',
      title: 'Booking & contact',
      subtitle: 'Une date, une collab, un remix ?',
      name: 'Ton nom',
      email: 'Ton email',
      message: 'Ton message…',
      send: 'Envoyer',
      or: 'ou directement',
      subjects: {
        booking: 'Booking / Date',
        collab: 'Collaboration',
        remix: 'Remix',
        press: 'Presse / Média',
        other: 'Autre',
      },
    },
    footer: { rights: 'Tous droits réservés.' },
    links: { official: 'Site officiel', listen: 'Écouter LALZIN', back: 'Retour au site' },
    plugins: {
      nav: 'Plugins',
      eyebrow: 'Groove Knobs',
      title: 'Les plugins',
      suiteIntro:
        'Des plugins pensés pour le dancefloor : un seul knob, une seule idée, zéro mode d’emploi. Gratuits, VST3 / AU / Standalone.',
      teaserTitle: 'Groove Knobs',
      linksTitle: 'Plugins gratuits',
      teaserCta: 'Découvrir les plugins',
      free: 'Gratuit',
      download: 'Télécharger gratuitement',
      downloadShort: 'Télécharger',
      version: 'Version',
      by: 'par',
      discover: 'Voir le plugin',
      soon: 'Bientôt',
      soonOther: 'D’autres plugins arrivent.',
      suiteTitle: 'Toute la suite',
      suiteText: 'Les {n} plugins en un seul installateur, à jour en {v}.',
      suiteCta: 'Télécharger la suite',
      suiteFormTitle: 'Reçois la suite par email',
      suiteDetails: 'Ce qu’elle contient',
      filterAll: 'Tous',
      filterEffects: 'Effets',
      filterInstruments: 'Instruments',
      filterLabel: 'Filtrer les plugins',
      suitePage: {
        intro:
          'Tous les plugins Groove Knobs en un seul installateur : un passage, et ils sont tous dans ton DAW. Gratuit, comme chaque plugin.',
        contentsTitle: 'Ce que contient la suite',
        withSend: 'avec Kick Lock Send',
        viewPlugin: 'Voir le plugin',
        alone: 'Tu peux aussi télécharger chaque plugin séparément depuis sa page.',
      },
      tipLabel: 'Conseil',
      callouts: {
        slapper: [
          {
            kind: 'box',
            title: 'Jouer',
            body: 'Charge Slapper sur une piste MIDI. En MONO, une note jouée par-dessus une autre glisse jusqu’à elle. Une vélocité très douce (moins de 20) donne une ghost note. Le choix du moteur, ENGINE, se trouve à gauche de Pluck.',
          },
        ],
        crackle: [
          {
            kind: 'box',
            title: 'GRAIN et AUTO',
            body: 'GRAIN règle tout. Dans « ⋯ », chaque effet suit GRAIN tant que son voyant AUTO est allumé. Tourne-le et il devient indépendant ; un clic sur AUTO le rend à GRAIN. NOISE règle le niveau des bruits.',
          },
        ],
        'head-spin': [
          {
            kind: 'box',
            title: 'Dessine ta forme',
            body: 'Clique sur le crayon, puis trace le chemin autour de Kiko d’un seul geste.',
          },
          {
            kind: 'tip',
            title: 'Enceintes ou casque',
            body: 'Au casque, choisis le rendu casque (binaural) : le modèle de tête place le son autour de toi, devant comme derrière. Sur enceintes, garde le rendu enceintes. Dans les deux cas, 3D accentue l’avant, l’arrière et la distance.',
          },
        ],
        ballroom: [
          {
            kind: 'box',
            title: 'CLEAR, la réverbe qui s’efface',
            body: 'Sur une voix ou une boucle, monte CLEAR : la queue recule pendant que la musique joue et fleurit dans les silences, bande par bande.',
          },
          {
            kind: 'tip',
            title: 'En insert ou en retour',
            body: 'En insert, SPACE règle le dry / wet. Sur une piste de retour, mets SPACE à 100 %.',
          },
        ],
        'kick-lock': [
          {
            kind: 'tip',
            title: 'PRECISION',
            body: 'Sous PRECISE, choisis la latence : 35 ms le plus léger, 50 ms par défaut, 65 ms pour la rotation en place avant le kick, 340 ms pour voir toute la collision. Le DAW compense cette latence au mixage ; pour jouer en direct, passe en LIVE (32 ms).',
          },
        ],
        'daft-chunk': [
          {
            kind: 'box',
            title: 'LOOP CREATOR',
            body: 'Choisis un style, tourne CHOP de ORDER (l’ordre du sample) à WILD (la découpe sauvage), puis clique sur LOOP CREATOR : une boucle naît, jouée au tempo d’Ableton. ENCORE en fait 4 variantes ; l’étoile garde une boucle.',
          },
          {
            kind: 'box',
            title: 'Glisse dans Ableton',
            body: 'Sous chaque boucle, glisse sur une piste WAV (l’audio, un nombre exact de mesures), MIDI (les notes, à rejouer dans Daft Chunk) ou KIT (les tranches, pour un Drum Rack).',
          },
          {
            kind: 'tip',
            title: 'Instrument',
            body: 'Charge Daft Chunk sur une piste MIDI : les tranches se jouent à partir de Do1 (C1).',
          },
        ],
        'hands-up': [
          {
            kind: 'box',
            title: 'Tiens, relâche',
            body: 'Tiens une touche à partir de Do3 : la montée démarre (AUTO RISE règle sa longueur). Relâche : c’est le drop, avec son impact. Sous Do3, la même touche joue un downlifter.',
          },
          {
            kind: 'box',
            title: 'Une ligne par pad',
            body: 'Allume SEQ : chaque pad (snare, clap, tom, ton sample) joue sa propre ligne. Le voyant devant le nom coupe la ligne ; glisse un fichier audio sur une ligne pour le jouer sur ce pad.',
          },
          {
            kind: 'tip',
            title: 'Instrument',
            body: 'Charge Hands Up sur une piste MIDI. RENDER fait de la montée un WAV à glisser sur une piste audio.',
          },
        ],
        backwash: [
          {
            kind: 'box',
            title: 'STUDIO en quatre gestes',
            body: 'En haut à gauche, passe de EFFECT à STUDIO. GRAB prend les 1, 2, 4 ou 8 dernières mesures jouées (ou dépose un fichier audio sur la forme d’onde). Clique un mot (Maj+clic pour en ajouter), choisis RISER, STUTTER, THROW ou SWELL, écoute avec PLAY, puis glisse DRAG WAV sur une piste.',
          },
          {
            kind: 'box',
            title: 'REC, plus rapide que GRAB',
            body: 'Clique REC : l’enregistrement part à la prochaine barre de mesure, pendant que le DAW joue. Clique STOP quand tu veux : ce qui est enregistré devient la prise (en mesures entières, 8 au plus). La fenêtre du plugin doit rester ouverte.',
          },
          {
            kind: 'box',
            title: 'Où poser le WAV',
            body: 'Le fichier commence sur une barre de mesure et son DROP tombe sur une barre : pose-le sur une barre, il tombe juste. THROW garde le mot à sa place dans la mesure. EXPORT FX ONLY donne le même fichier sans le son d’origine, à poser sous la piste d’origine.',
          },
          {
            kind: 'tip',
            title: 'Page STUDIO = effet coupé',
            body: 'Tant que la page STUDIO est choisie, les souffles de la page EFFECT ne jouent plus, même fenêtre fermée : tu entends ta piste telle quelle pour GRAB, REC et PLAY. Repasse sur EFFECT pour les retrouver.',
          },
        ],
      },
      instrument: 'Instrument',
      effect: 'Effet',
      styles: 'Styles',
      latency: 'Latence',
      signature: 'Signature',
      includes: 'Contient',
      signedApple: 'Signé et vérifié par Apple',
      usage: {
        'pew-pew': 'À charger sur une piste MIDI (instruments).',
        'sing-it-back':
          'Sur une piste de voix seule (stem, a cappella), pas un morceau complet. Règle d’abord le ton et la gamme.',
      },
      highlights: 'Points forts',
      presets: 'Presets',
      states: 'En images',
      requirements: 'Configuration requise',
      formats: 'Formats',
      size: 'Taille',
      osUnavailable: 'La version Windows arrive bientôt.',
      installGuide: 'Guide d’installation',
      backToPlugins: 'Tous les plugins',
      /* Formulaire */
      form: {
        title: 'Reçois le plugin par email',
        subtitle:
          'On t’envoie le lien de téléchargement tout de suite. Gratuit, sans compte à créer.',
        email: 'Ton email',
        emailPlaceholder: 'toi@exemple.com',
        os: 'Ton système',
        alsoWant: 'J’en profite pour prendre aussi :',
        newsletter:
          'Je veux recevoir les nouveaux plugins et les sorties de LALZIN (facultatif, désinscription en un clic).',
        privacy: 'Politique de confidentialité',
        privacyNote: 'Ton email sert à t’envoyer les liens. Rien d’autre sans ton accord. Voir la',
        submit: 'Recevoir le lien',
        sending: 'Envoi…',
        errorEmail: 'Email invalide.',
        errorOS: 'Choisis ton système.',
        errorGeneric: 'Échec de l’envoi. Réessaie dans un instant.',
        errorMailer: 'L’envoi d’emails n’est pas encore opérationnel. Réessaie plus tard.',
        errorRate: 'Trop de demandes. Réessaie plus tard.',
        errorCaptcha: 'Vérification anti-robot échouée. Recharge la page.',
      },
      /* Page merci */
      thanks: {
        title: 'Regarde ta boîte mail',
        subtitle:
          'Le lien de téléchargement vient de partir. Il est valable 7 jours. Pense à regarder dans les spams.',
        nothing: 'Je n’ai rien reçu',
        resent: 'C’est reparti ! Vérifie ta boîte mail.',
        wait: 'Patiente encore {s} s',
        followTitle: 'Suis le groove',
        followText:
          'Les plugins sont gratuits et le resteront. Si tu veux rendre la pareille, le plus simple c’est de me suivre : c’est là que j’annonce les nouveaux.',
        followCta: 'Suivre sur Instagram',
        donateTitle: 'Les plugins sont gratuits',
        donateText:
          'Si celui-là te sert, un petit don aide à en sortir d’autres. C’est libre, et ça ne change rien à ton téléchargement.',
        donateFree: 'Montant libre',
        donateThanks: 'Merci.',
        installCta: 'Comment l’installer',
      },
      /* Guide d'installation */
      install: {
        title: 'Installer les plugins',
        subtitle: 'Deux minutes, et le knob est dans ton DAW.',
        macTitle: 'macOS',
        macSteps: [
          'Ouvre le fichier .pkg téléchargé et suis l’installation : il est signé et vérifié par Apple, aucun avertissement à contourner.',
        ],
        winTitle: 'Windows',
        winSteps: [
          'Lance le fichier .exe téléchargé.',
          'Si SmartScreen affiche un avertissement : « Informations complémentaires » > « Exécuter quand même ».',
        ],
        dawTitle: 'Dans ton DAW (exemple Ableton Live)',
        dawSteps: [
          'Réglages > Plug-Ins > Rescan.',
          'Les effets apparaissent dans VST3 / Audio Units > LALZIN.',
          'Pew Pew, Slapper et Daft Chunk sont des instruments : charge-les sur une piste MIDI, pas sur une piste audio.',
        ],
        noteTitle: 'Bon à savoir',
        notes: [
          'Backwash démarre en mode LIVE (zéro latence) : il écoute la première mesure avant de produire son souffle.',
          'Sing It Back se pose sur une piste de voix seule (stem, a cappella) : règle d’abord le ton et la gamme, puis monte CROWD.',
        ],
        updatesTitle: 'Mises à jour',
        updatesSteps: [
          'Le plugin vérifie une fois par jour s’il existe une nouvelle version.',
          'Si oui, un badge MAJ apparaît à côté de « made by LALZIN » ; un clic ouvre la page du plugin.',
          'Installe la nouvelle version par-dessus l’ancienne, rien à désinstaller.',
          'Clic droit sur « made by LALZIN » pour désactiver cette vérification.',
        ],
        problem: 'Un souci ? Écris-moi :',
      },
      /* Lien expiré */
      expired: {
        title: 'Ce lien a expiré',
        text: 'Les liens sont valables 7 jours. Redemande-en un, c’est immédiat.',
      },
    },
    notFound: {
      title: 'Page introuvable',
      text: 'Cette page n’existe pas, ou plus. Le groove, lui, est toujours là.',
      home: 'Retour à l’accueil',
      plugins: 'Les plugins',
      links: 'Tous les liens',
    },
    privacy: {
      title: 'Politique de confidentialité',
      updated: 'Dernière mise à jour',
      intro:
        'Ce site collecte le minimum : voici exactement quoi, pourquoi, et comment t’en débarrasser.',
      sections: [
        {
          title: 'Responsable du traitement',
          body: '{editeur}, éditeur de ce site (voir les mentions légales). Pour toute question sur tes données, écris à {email}.',
        },
        {
          title: 'Ce qui est collecté',
          body: 'Quand tu demandes un plugin : ton adresse email, le système choisi (macOS ou Windows), les plugins demandés, la langue du site, ton choix concernant la newsletter, une empreinte de ton adresse IP (hachée, non réversible) et ton navigateur. Le formulaire de contact ouvre simplement ta messagerie : rien n’est enregistré par le site.',
        },
        {
          title: 'À quoi ça sert, et sur quelle base',
          body: 'Rien d’autre que ce qui suit.',
          items: [
            'Envoyer tes liens de téléchargement : c’est le service que tu demandes (exécution de ta demande).',
            'Compter les téléchargements par plugin et par système, et limiter les abus (robots, envois en masse) : intérêt légitime à faire fonctionner et protéger le service.',
            'Newsletter : uniquement si tu as coché la case (consentement, retirable à tout moment).',
          ],
        },
        {
          title: 'Emails',
          body: 'L’email qui contient tes liens est transactionnel : tu le reçois parce que tu l’as demandé. Aucun email promotionnel ne part sans la case newsletter cochée, et chaque newsletter contient un lien de désinscription.',
        },
        {
          title: 'Vérification des mises à jour',
          body: 'Une fois par jour, le plugin installé demande au site s’il existe une version plus récente. Cette requête transmet ton adresse IP, ainsi que le nom et la version du plugin dans l’en-tête technique du navigateur (User-Agent : GrooveKnobs/<plugin>/<version>). Rien d’autre n’est envoyé, rien n’est associé à ton email, et ces informations restent dans les journaux du serveur. La vérification se désactive dans le plugin, par un clic droit sur « made by LALZIN ».',
        },
        {
          title: 'Mini-jeux',
          body: 'Le tableau des scores enregistre le pseudo que tu choisis, ton score, ton nombre de niveaux, la durée de ta partie et une empreinte hachée de ton adresse IP (anti-triche). Si tu es dans le Top 10, tu peux laisser ton email : il sert uniquement à te contacter si tu gagnes le cadeau du jour de sortie, n’est jamais affiché ni transmis, et il est supprimé au plus tard 3 mois après la sortie du jeu.',
        },
        {
          id: 'cookies',
          title: 'Cookies et stockage dans ton navigateur',
          body: 'Aucun cookie publicitaire, aucune mesure d’audience, aucun pistage. Le site n’utilise que ce qui est nécessaire à son fonctionnement ou à tes réglages, ce qui ne demande pas de consentement (article 82 de la loi Informatique et Libertés) : c’est pour ça qu’il n’y a pas de bandeau.',
          items: [
            'Langue choisie, popup « nouveau titre » déjà fermée : stockage local du navigateur, jusqu’à ce que tu le vides.',
            'Langue à la première visite : proposée d’après le pays de ton adresse IP (fourni par Vercel) et la langue de ton navigateur. Ni l’adresse ni le pays ne sont enregistrés ; la langue déduite reste dans le stockage de l’onglet jusqu’à sa fermeture.',
            'Mini-jeu : progression, réglage du son, tutoriel déjà vu, pseudo et meilleurs scores, en stockage local ; un cookie d’accès quand le jeu est en accès anticipé.',
            'Formulaire de téléchargement : Cloudflare Turnstile vérifie que tu n’es pas un robot. Il ne sert ni à la publicité ni au suivi.',
            'Clip vidéo : rien n’est chargé depuis YouTube tant que tu n’appuies pas sur lecture. La lecture passe ensuite par youtube-nocookie.com, le mode de YouTube qui ne dépose pas de cookie avant la lecture.',
            'Administration du site : un cookie de session, réservé à l’éditeur.',
          ],
        },
        {
          title: 'Durée de conservation',
          body: 'Les demandes et les statistiques de téléchargement sont conservées 24 mois, puis supprimées. Les journaux techniques de l’hébergeur sont conservés quelques jours.',
        },
        {
          title: 'Sous-traitants et transferts hors de l’Union européenne',
          body: 'Resend (envoi des emails), Supabase (base de données), Cloudflare (protection anti-robot et stockage des fichiers) et Vercel (hébergement du site). Certains sont établis aux États-Unis : ces transferts sont encadrés par le Data Privacy Framework entre l’UE et les États-Unis ou par les clauses contractuelles types de la Commission européenne. Tes données ne sont jamais vendues ni louées.',
        },
        {
          title: 'Tes droits',
          body: 'Tu peux demander l’accès à tes données, leur correction, leur suppression, leur portabilité, la limitation de leur traitement ou t’y opposer, et retirer ton consentement à la newsletter, à tout moment, par email. Réponse sous 30 jours. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).',
        },
      ],
      contact: 'Contact :',
    },
    legalNav: { legal: 'Mentions légales', privacy: 'Confidentialité', cookies: 'Cookies' },
    legalPage: {
      title: 'Mentions légales',
      intro: 'Qui édite ce site, qui l’héberge, et les règles qui s’y appliquent.',
      publisher: 'Éditeur',
      labels: {
        name: 'Nom',
        stage: 'Nom d’artiste',
        status: 'Statut',
        address: 'Adresse',
        siret: 'SIRET',
        phone: 'Téléphone',
        email: 'Email',
        director: 'Directeur de la publication',
      },
      host: 'Hébergement',
      hostBody: 'Le site est hébergé par :',
      sections: [
        {
          title: 'Propriété intellectuelle',
          body: 'La musique, les visuels, les logos, les mascottes, les textes et le code de ce site appartiennent à LALZIN, sauf mention contraire. Toute reproduction ou réutilisation sans autorisation écrite est interdite. Les marques et logos des plateformes citées (Spotify, Apple Music, YouTube, Instagram…) appartiennent à leurs propriétaires.',
        },
        {
          title: 'Plugins Groove Knobs',
          body: 'Les plugins sont gratuits et distribués sous licence freeware, jointe à chaque installateur.',
          items: [
            'Tu peux les installer et les utiliser sur tous tes ordinateurs, pour un usage personnel ou commercial (production, live, diffusion). La musique que tu crées avec t’appartient, sans redevance ni crédit obligatoire.',
            'Tu ne peux pas les vendre, les louer, les intégrer à un autre produit ou les redistribuer en dehors de ce site sans autorisation écrite.',
            'Ils sont fournis « en l’état », sans garantie. Pense à sauvegarder tes projets.',
          ],
        },
        {
          title: 'Liens externes',
          body: 'Le site renvoie vers des plateformes tierces (streaming, réseaux sociaux, boutique). Leur contenu et leurs conditions relèvent de leurs éditeurs. Les achats de merch se font sur la boutique en ligne, qui a ses propres conditions de vente.',
        },
        {
          title: 'Données personnelles et cookies',
          body: 'Voir la politique de confidentialité : ce qui est collecté, pourquoi, combien de temps, et comment exercer tes droits.',
        },
        {
          title: 'Droit applicable',
          body: 'Ces mentions sont soumises au droit français.',
        },
      ],
      seePrivacy: 'Politique de confidentialité',
    },
    promo: {
      badge: 'Nouveau titre',
      out: 'Disponible maintenant',
      soon: 'Bientôt disponible',
      listen: 'Écouter',
      presave: 'Pré-enregistrer',
      later: 'Plus tard',
    },
  },

  en: {
    nav: {
      home: 'Home',
      about: 'Bio',
      discography: 'Music',
      video: 'Video',
      live: 'Live',
      socials: 'Socials',
      merch: 'Shop',
      contact: 'Booking',
      links: 'Links',
      plugins: 'Plugins',
    },
    hero: { listen: 'Listen', booking: 'Booking', loading: 'Loading the disco ball…' },
    about: { eyebrow: 'The artist', title: 'Pure groove energy' },
    discography: {
      eyebrow: 'Discography',
      title: 'Releases & Remixes',
      subtitle: 'Tap a cover to listen.',
      featured: 'Featured',
      presave: 'Soon',
    },
    video: { eyebrow: 'Video', watch: 'Play video', youtube: 'Watch on YouTube', notice: 'The video plays from YouTube' },
    live: {
      eyebrow: 'Live',
      title: 'Upcoming shows',
      soon: 'Dates announced soon',
      soonText: 'Upcoming events are coming very soon. For a date or booking, it’s right below.',
      book: 'Book a date',
      tickets: 'Tickets',
    },
    socials: { eyebrow: 'Socials', title: 'Follow the groove', subtitle: 'On every platform.' },
    merch: {
      eyebrow: 'Shop',
      title: 'Merch',
      subtitle: 'Tees, vinyl & goodies, coming soon.',
      soon: 'Soon',
      soonBtn: 'Coming soon',
      visit: 'Visit the shop',
      comingSoon: 'Shop coming soon',
      comingSoonText: 'Official LALZIN merch is on the way: tees, vinyl & goodies. Stay tuned.',
    },
    contact: {
      eyebrow: 'Contact',
      title: 'Booking & contact',
      subtitle: 'A date, a collab, a remix?',
      name: 'Your name',
      email: 'Your email',
      message: 'Your message…',
      send: 'Send',
      or: 'or directly',
      subjects: {
        booking: 'Booking / Date',
        collab: 'Collaboration',
        remix: 'Remix',
        press: 'Press / Media',
        other: 'Other',
      },
    },
    footer: { rights: 'All rights reserved.' },
    links: { official: 'Official website', listen: 'Listen to LALZIN', back: 'Back to site' },
    plugins: {
      nav: 'Plugins',
      eyebrow: 'Groove Knobs',
      title: 'The plugins',
      suiteIntro:
        'Plugins made for the dancefloor: one knob, one idea, no manual. Free, VST3 / AU / Standalone.',
      teaserTitle: 'Groove Knobs',
      linksTitle: 'Free plugins',
      teaserCta: 'See the plugins',
      free: 'Free',
      download: 'Download for free',
      downloadShort: 'Download',
      version: 'Version',
      by: 'by',
      discover: 'View plugin',
      soon: 'Soon',
      soonOther: 'More plugins on the way.',
      suiteTitle: 'The whole suite',
      suiteText: 'All {n} plugins in a single installer, up to date at {v}.',
      suiteCta: 'Download the suite',
      suiteFormTitle: 'Get the suite by email',
      suiteDetails: 'What’s inside',
      filterAll: 'All',
      filterEffects: 'Effects',
      filterInstruments: 'Instruments',
      filterLabel: 'Filter plugins',
      suitePage: {
        intro:
          'Every Groove Knobs plugin in a single installer: one run, and they are all in your DAW. Free, like every plugin.',
        contentsTitle: 'What is in the suite',
        withSend: 'with Kick Lock Send',
        viewPlugin: 'View plugin',
        alone: 'You can also download each plugin on its own from its page.',
      },
      tipLabel: 'Tip',
      callouts: {
        slapper: [
          {
            kind: 'box',
            title: 'Playing',
            body: 'Load Slapper on a MIDI track. In MONO, a note played over another one slides into it. A very soft velocity (under 20) gives a ghost note. The engine selector, ENGINE, sits to the left of Pluck.',
          },
        ],
        crackle: [
          {
            kind: 'box',
            title: 'GRAIN and AUTO',
            body: 'GRAIN sets everything. In “⋯”, each effect follows GRAIN as long as its AUTO light is on. Turn it and it goes its own way; one click on AUTO hands it back to GRAIN. NOISE sets the level of the noises.',
          },
        ],
        'head-spin': [
          {
            kind: 'box',
            title: 'Draw your shape',
            body: 'Click the pencil, then trace the path around Kiko in a single stroke.',
          },
          {
            kind: 'tip',
            title: 'Speakers or headphones',
            body: 'On headphones, pick the headphone (binaural) render: the head model places the sound around you, in front and behind. On speakers, keep the speaker render. Either way, 3D pushes front, back and distance.',
          },
        ],
        ballroom: [
          {
            kind: 'box',
            title: 'CLEAR, the reverb that steps aside',
            body: 'On a vocal or a loop, raise CLEAR: the tail steps back while the music plays and blooms in the gaps, band by band.',
          },
          {
            kind: 'tip',
            title: 'Insert or return',
            body: 'On an insert, SPACE sets the dry / wet. On a return track, set SPACE to 100 %.',
          },
        ],
        'kick-lock': [
          {
            kind: 'tip',
            title: 'PRECISION',
            body: 'Under PRECISE, pick the latency: 35 ms the lightest, 50 ms by default, 65 ms for the in-place rotation before the kick, 340 ms to see the whole collision. Your DAW compensates for it when mixing; to play live, switch to LIVE (32 ms).',
          },
        ],
        'daft-chunk': [
          {
            kind: 'box',
            title: 'LOOP CREATOR',
            body: 'Pick a style, turn CHOP from ORDER (the sample’s order) to WILD (the wild chop), then click LOOP CREATOR: a loop is born, played at Ableton’s tempo. ENCORE makes 4 variants; the star keeps a loop.',
          },
          {
            kind: 'box',
            title: 'Drag into Ableton',
            body: 'Under each loop, drag onto a track as WAV (the audio, an exact number of bars), MIDI (the notes, to replay in Daft Chunk) or KIT (the slices, for a Drum Rack).',
          },
          {
            kind: 'tip',
            title: 'Instrument',
            body: 'Load Daft Chunk on a MIDI track: the slices play from C1.',
          },
        ],
        'hands-up': [
          {
            kind: 'box',
            title: 'Hold, let go',
            body: 'Hold a key from C3 up: the rise starts (AUTO RISE sets its length). Let go: that’s the drop, with its impact. Below C3, the same key plays a downlifter.',
          },
          {
            kind: 'box',
            title: 'One line per pad',
            body: 'Switch SEQ on: every pad (snare, clap, tom, your sample) plays its own line. The light before a name mutes the line; drop an audio file on a line to play it on that pad.',
          },
          {
            kind: 'tip',
            title: 'Instrument',
            body: 'Load Hands Up on a MIDI track. RENDER turns the rise into a WAV to drag onto an audio track.',
          },
        ],
        backwash: [
          {
            kind: 'box',
            title: 'STUDIO in four moves',
            body: 'Top left, switch from EFFECT to STUDIO. GRAB takes the last 1, 2, 4 or 8 bars played (or drop an audio file on the waveform). Click a word (Shift+click to add more), pick RISER, STUTTER, THROW or SWELL, listen with PLAY, then drag DRAG WAV onto a track.',
          },
          {
            kind: 'box',
            title: 'REC, faster than GRAB',
            body: 'Click REC: recording starts at the next bar line while the DAW plays. Click STOP whenever you want: what was recorded becomes the take (whole bars, 8 at most). Keep the plugin window open.',
          },
          {
            kind: 'box',
            title: 'Where to drop the WAV',
            body: 'The file starts on a bar line and its DROP lands on a bar line: drop it on a bar and it falls right. THROW keeps the word in its place in the bar. EXPORT FX ONLY gives the same file without the original sound, to lay under the original track.',
          },
          {
            kind: 'tip',
            title: 'STUDIO page = effect muted',
            body: 'While the STUDIO page is chosen, the EFFECT page’s swells stop playing, even with the window closed: you hear your track as it is for GRAB, REC and PLAY. Go back to EFFECT to get them back.',
          },
        ],
      },
      instrument: 'Instrument',
      effect: 'Effect',
      styles: 'Styles',
      latency: 'Latency',
      signature: 'Signature',
      includes: 'Includes',
      signedApple: 'Signed and verified by Apple',
      usage: {
        'pew-pew': 'Load it on a MIDI track (instruments).',
        'sing-it-back':
          'On a solo vocal track (stem, a cappella), not a full mix. Set the key and scale first.',
      },
      highlights: 'Highlights',
      presets: 'Presets',
      states: 'In pictures',
      requirements: 'Requirements',
      formats: 'Formats',
      size: 'Size',
      osUnavailable: 'The Windows build is coming soon.',
      installGuide: 'Installation guide',
      backToPlugins: 'All plugins',
      /* Form */
      form: {
        title: 'Get the plugin by email',
        subtitle: 'We send the download link right away. Free, no account needed.',
        email: 'Your email',
        emailPlaceholder: 'you@example.com',
        os: 'Your system',
        alsoWant: 'While you’re here, also send me:',
        newsletter:
          'I want to hear about new plugins and LALZIN releases (optional, one-click unsubscribe).',
        privacy: 'Privacy policy',
        privacyNote: 'Your email is only used to send the links. Nothing else without your consent. See the',
        submit: 'Send me the link',
        sending: 'Sending…',
        errorEmail: 'Invalid email.',
        errorOS: 'Pick your system.',
        errorGeneric: 'Sending failed. Please try again in a moment.',
        errorMailer: 'Email delivery is not operational yet. Please try again later.',
        errorRate: 'Too many requests. Please try again later.',
        errorCaptcha: 'Anti-bot check failed. Please reload the page.',
      },
      /* Thanks page */
      thanks: {
        title: 'Check your inbox',
        subtitle:
          'The download link is on its way. It stays valid for 7 days. Have a look in your spam folder too.',
        nothing: 'I got nothing',
        resent: 'Sent again! Check your inbox.',
        wait: 'Please wait {s} s',
        followTitle: 'Follow the groove',
        followText:
          'The plugins are free and will stay free. If you want to give something back, the easiest is to follow me: that’s where new ones get announced.',
        followCta: 'Follow on Instagram',
        donateTitle: 'The plugins are free',
        donateText:
          'If this one earns its place, a small tip helps me make more. Entirely optional, and it changes nothing about your download.',
        donateFree: 'Any amount',
        donateThanks: 'Thank you.',
        installCta: 'How to install it',
      },
      /* Install guide */
      install: {
        title: 'Installing the plugins',
        subtitle: 'Two minutes, and the knob is in your DAW.',
        macTitle: 'macOS',
        macSteps: [
          'Open the downloaded .pkg file and follow the installer: it is signed and verified by Apple, with no warning to bypass.',
        ],
        winTitle: 'Windows',
        winSteps: [
          'Run the downloaded .exe file.',
          'If SmartScreen warns you: “More info” > “Run anyway”.',
        ],
        dawTitle: 'In your DAW (Ableton Live example)',
        dawSteps: [
          'Settings > Plug-Ins > Rescan.',
          'The effects show up under VST3 / Audio Units > LALZIN.',
          'Pew Pew, Slapper and Daft Chunk are instruments: load them on a MIDI track, not an audio track.',
        ],
        noteTitle: 'Good to know',
        notes: [
          'Backwash starts in LIVE mode (zero latency): it listens to the first bar before producing its swell.',
          'Sing It Back goes on a solo vocal track (stem, a cappella): set the key and scale first, then raise CROWD.',
        ],
        updatesTitle: 'Updates',
        updatesSteps: [
          'The plugin checks once a day whether a new version exists.',
          'If so, an update badge appears next to “made by LALZIN”; one click opens the plugin page.',
          'Install the new version over the old one, nothing to uninstall.',
          'Right-click “made by LALZIN” to turn this check off.',
        ],
        problem: 'Something wrong? Write to me:',
      },
      /* Expired link */
      expired: {
        title: 'This link has expired',
        text: 'Links stay valid for 7 days. Ask for a new one, it’s instant.',
      },
    },
    notFound: {
      title: 'Page not found',
      text: 'This page does not exist, or no longer does. The groove, however, is still here.',
      home: 'Back to home',
      plugins: 'The plugins',
      links: 'All the links',
    },
    privacy: {
      title: 'Privacy policy',
      updated: 'Last updated',
      intro: 'This site collects the bare minimum: here is exactly what, why, and how to get rid of it.',
      sections: [
        {
          title: 'Data controller',
          body: '{editeur}, publisher of this site (see the legal notice). For any question about your data, write to {email}.',
        },
        {
          title: 'What is collected',
          body: 'When you request a plugin: your email address, the system you picked (macOS or Windows), the plugins requested, the site language, your newsletter choice, a fingerprint of your IP address (hashed, not reversible) and your browser. The contact form simply opens your email app: the site stores nothing.',
        },
        {
          title: 'What it is used for, and on what basis',
          body: 'Nothing beyond the following.',
          items: [
            'Sending your download links: the service you ask for (performance of your request).',
            'Counting downloads per plugin and per system, and limiting abuse (bots, bulk sign-ups): legitimate interest in running and protecting the service.',
            'Newsletter: only if you ticked the box (consent, which you can withdraw at any time).',
          ],
        },
        {
          title: 'Emails',
          body: 'The email with your links is transactional: you get it because you asked for it. No promotional email is ever sent without the newsletter box ticked, and every newsletter carries an unsubscribe link.',
        },
        {
          title: 'Update checks',
          body: 'Once a day, the installed plugin asks the site whether a newer version exists. That request carries your IP address, plus the plugin name and version in the technical User-Agent header (GrooveKnobs/<plugin>/<version>). Nothing else is sent, nothing is tied to your email, and this stays in the server logs. The check can be turned off inside the plugin, by right-clicking “made by LALZIN”.',
        },
        {
          title: 'Mini-games',
          body: 'The leaderboard stores the nickname you choose, your score, the number of levels, how long your run took and a hashed fingerprint of your IP address (anti-cheat). If you make the Top 10, you can leave your email: it is only used to contact you if you win the release-day gift, it is never shown or shared, and it is deleted at the latest 3 months after the game’s release.',
        },
        {
          id: 'cookies',
          title: 'Cookies and browser storage',
          body: 'No advertising cookies, no audience measurement, no tracking. The site only uses what it needs to work or to remember your settings, which requires no consent under French and EU rules: that is why there is no banner.',
          items: [
            'Chosen language, “new track” popup already closed: browser local storage, until you clear it.',
            'Language on your first visit: suggested from the country of your IP address (provided by Vercel) and your browser language. Neither the address nor the country is stored; the guessed language stays in the tab’s storage until you close it.',
            'Mini-game: progress, sound setting, tutorial already seen, nickname and best scores in local storage; an access cookie while the game is in early access.',
            'Download form: Cloudflare Turnstile checks that you are not a bot. It is not used for advertising or tracking.',
            'Music video: nothing is loaded from YouTube until you press play. Playback then goes through youtube-nocookie.com, the YouTube mode that sets no cookie before playback.',
            'Site administration: a session cookie, for the publisher only.',
          ],
        },
        {
          title: 'How long it is kept',
          body: 'Requests and download statistics are kept for 24 months, then deleted. The host’s technical logs are kept for a few days.',
        },
        {
          title: 'Processors and transfers outside the EU',
          body: 'Resend (sending emails), Supabase (database), Cloudflare (anti-bot protection and file storage) and Vercel (website hosting). Some are based in the United States: these transfers rely on the EU-US Data Privacy Framework or the European Commission’s standard contractual clauses. Your data is never sold or rented.',
        },
        {
          title: 'Your rights',
          body: 'You can ask for access to your data, its correction, deletion or portability, restrict or object to its processing, and withdraw your newsletter consent, at any time, by email. Answer within 30 days. If you believe your rights are not respected, you can lodge a complaint with the CNIL, the French data protection authority (cnil.fr).',
        },
      ],
      contact: 'Contact:',
    },
    legalNav: { legal: 'Legal notice', privacy: 'Privacy', cookies: 'Cookies' },
    legalPage: {
      title: 'Legal notice',
      intro: 'Who publishes this site, who hosts it, and the rules that apply.',
      publisher: 'Publisher',
      labels: {
        name: 'Name',
        stage: 'Artist name',
        status: 'Status',
        address: 'Address',
        siret: 'SIRET (French business ID)',
        phone: 'Phone',
        email: 'Email',
        director: 'Publication director',
      },
      host: 'Hosting',
      hostBody: 'The site is hosted by:',
      sections: [
        {
          title: 'Intellectual property',
          body: 'The music, artwork, logos, mascots, texts and code of this site belong to LALZIN unless stated otherwise. Any reproduction or reuse without written permission is prohibited. The names and logos of the platforms mentioned (Spotify, Apple Music, YouTube, Instagram…) belong to their owners.',
        },
        {
          title: 'Groove Knobs plugins',
          body: 'The plugins are free and distributed under a freeware licence, included with every installer.',
          items: [
            'You can install and use them on all your computers, for personal or commercial use (production, live, broadcast). The music you make with them is yours, with no royalty or credit required.',
            'You may not sell, rent, bundle them into another product or redistribute them outside this site without written permission.',
            'They are provided “as is”, without warranty. Back up your projects.',
          ],
        },
        {
          title: 'External links',
          body: 'The site links to third-party platforms (streaming, social networks, shop). Their content and terms are their publishers’ responsibility. Merch is bought on the online shop, which has its own terms of sale.',
        },
        {
          title: 'Personal data and cookies',
          body: 'See the privacy policy: what is collected, why, for how long, and how to exercise your rights.',
        },
        {
          title: 'Governing law',
          body: 'This notice is governed by French law.',
        },
      ],
      seePrivacy: 'Privacy policy',
    },
    promo: {
      badge: 'New track',
      out: 'Out now',
      soon: 'Coming soon',
      listen: 'Listen',
      presave: 'Pre-save',
      later: 'Later',
    },
  },
} as const;

export type UI = (typeof ui)[BaseLang];
