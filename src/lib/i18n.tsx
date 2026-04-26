import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Locale = "fr" | "en";
const STORAGE_KEY = "node47.locale";

type Dict = Record<string, string>;

const fr: Dict = {
  // Common
  "common.loading": "Chargement…",
  "common.close": "Fermer",
  "common.refresh": "Actualiser",
  "common.cancel": "Annuler",
  "common.save": "Enregistrer",
  "common.copy": "Copier",
  "common.copied": "Adresse copiée",

  // NavBar
  "nav.active": "ACTIF",
  "nav.plans": "Forfaits",
  "nav.about": "À propos",
  "nav.plansShort": "Plans",
  "nav.scan": "Scan",
  "nav.history": "Historique",
  "nav.admin": "Admin",
  "nav.signin": "Connexion",
  "nav.signup": "S'INSCRIRE",
  "nav.signout": "Déconnexion",
  "nav.console": "Console de scan",
  "nav.adminDesk": "Admin desk",
  "nav.refreshAccess": "Actualiser mon accès",
  "nav.statusActive": "actif",
  "nav.statusNoSub": "sans abonnement",
  "nav.until": "Jusqu'au",
  "nav.accessResynced": "Accès resynchronisé",
  "nav.subActiveUntil": "Abonnement actif jusqu'au",
  "nav.adminConfirmed": "Accès admin confirmé",
  "nav.noActiveSub": "Aucun abonnement actif",
  "nav.refreshFailed": "Échec de l'actualisation",

  // About
  "about.eyebrow": "À PROPOS DE NODE_47",
  "about.title1": "Un desk de scan,",
  "about.title2": "pas un oracle.",
  "about.lede": "NODE_47 est un moteur d'analyse des marchés football. Il scanne les fixtures du jour, applique douze phases de filtrage strictes — timing, cotes, mouvement de marché, lineup, pricing bookmaker, détection de pièges — et ne renvoie que ce qui survit. Tout le reste est rejeté en silence.",
  "about.s1.title": "Ce que fait l'application",
  "about.s1.body": "Vous choisissez une date cible (aujourd'hui, demain, ou J+2) et lancez un scan. Le moteur agrège les signaux de marché, les croise avec ses douze phases de validation, puis renvoie des match cards structurées et les top picks du jour, accompagnés d'un score de conviction et — quand la lecture est très claire — d'un banker. Si rien ne tient, le scan affiche No Bet. Le silence est aussi une réponse.",
  "about.s2.title": "Les douze phases",
  "about.s2.body": "Filtre temporel, signaux structurels, mouvement de cotes, qualité de lineup, pricing bookmaker, détection de pièges, cohérence cross-market, validation finale. Aucune valeur fabriquée, aucune intuition forcée. Si une phase échoue, le fixture est éliminé.",
  "about.s3.title": "Discipline plutôt que volume",
  "about.s3.body": "Deux scans par jour, pour tous. Un pour les premiers coups d'envoi, un pour la carte tardive. La rareté du scan est volontaire : elle force la sélection plutôt que la diffusion permanente.",
  "about.s4.title": "Paiement et accès",
  "about.s4.body": "Accès par forfait en USDT sur le réseau Tron (TRC20). Les durées vont d'une journée à un mois. Si vous renouvelez avant l'expiration, votre temps restant est conservé : la nouvelle durée s'ajoute à votre date d'expiration en cours.",
  "about.s5.title": "Ce que NODE_47 n'est pas",
  "about.s5.body": "Ce n'est pas un conseil financier, ce n'est pas une instruction. NODE_47 est un instrument analytique — vos décisions vous appartiennent. Le service est réservé aux personnes majeures dans une juridiction où le jeu est légal.",
  "about.ctaTitle": "Prêt à ouvrir le desk ?",
  "about.ctaBody": "Activez un forfait en USDT TRC20 et lancez votre premier scan en quelques minutes.",

  // Footer
  "footer.tagline": "Scan. Validate. Proceed. Le moteur de filtrage des marchés football pour traders disciplinés.",
  "footer.product": "PRODUIT",
  "footer.account": "COMPTE",
  "footer.methodology": "Méthodologie",
  "footer.faq": "FAQ",
  "footer.signin": "Connexion",
  "footer.signup": "Créer un compte",
  "footer.rights": "Tous droits réservés.",
  "footer.disclaimer": "Outil d'analyse — pas un conseil financier, pas une instruction. Jeu réservé aux 18+.",

  // Landing
  "landing.metaTitle": "NODE_47 — Le marché chuchote. Nous écoutons.",
  "landing.masthead": "NODE_47 — VOL. I · ÉDITION 01",
  "landing.svp": "SCAN · VALIDATE · PROCEED",
  "landing.eyebrow": "— Le desk d'un trader bookmaker",
  "landing.heroPart1": "Le marché",
  "landing.heroWhispers": "chuchote",
  "landing.heroPart2": ".",
  "landing.heroPart3": "Nous écoutons.",
  "landing.lede": "Un desk de scan discipliné pour les marchés football. Douze phases. Sans bruit. Sans valeur fabriquée.",
  "landing.openDesk": "OUVRIR LE DESK →",
  "landing.viewPlans": "VOIR LES FORFAITS",
  "landing.usdtLine": "· USDT TRC20 · 2 SCANS / JOUR · DÈS 2$",
  "landing.pricing": "// FORFAITS",
  "landing.pricingTitle": "Choisissez votre forfait",
  "landing.pricingSub1": "Tous les forfaits incluent",
  "landing.pricingSub2": "2 scans / jour",
  "landing.pricingSub3": "Paiement",
  "landing.pricingSub4": "USDT TRC20",
  "landing.pricingSub5": "via Binance.",
  "landing.signupCta": "S'INSCRIRE →",
  "landing.notes": "NOTES & QUESTIONS",
  "landing.notesTitle": "Pour votre considération.",
  "landing.method": "// MÉTHODOLOGIE",
  "landing.methodTitle1": "Douze phases.",
  "landing.methodTitle2": "Aucune valeur fabriquée.",
  "landing.methodBody": "Chaque scan traverse douze filtres : timing, cotes, mouvement de marché, lineup, bookmaker pricing, détection de pièges. Si un fixture ne passe pas, il est rejeté. Le silence est aussi une réponse.",

  // FAQ
  "faq.q1": "Pourquoi seulement deux scans par jour ?",
  "faq.a1": "La discipline est le produit. Deux scans vous forcent à choisir vos moments — un pour les premiers coups d'envoi, un pour la carte tardive. Plus de scans diluent l'attention.",
  "faq.q2": "Comment se passe le paiement ?",
  "faq.a2": "USDT sur le réseau Tron (TRC20), via Binance, TronLink ou tout wallet compatible. La vérification est automatique et on-chain. Un fallback manuel par notre desk complète tout ce que la chaîne n'aurait pas résolu sous 24h.",
  "faq.q3": "Que se passe-t-il si je renouvelle avant l'expiration ?",
  "faq.a3": "Votre temps restant est préservé. La nouvelle durée s'ajoute à votre date d'expiration actuelle — jamais perdue.",
  "faq.q4": "Les pronostics sont-ils gagnants à coup sûr ?",
  "faq.a4": "Non. NODE_47 est un instrument analytique, pas un oracle. Il filtre les marchés à travers un protocole strict — vos décisions restent les vôtres.",
  "faq.q5": "Pourquoi certains scans sont vides ?",
  "faq.a5": "Par design. Si aucun fixture ne survit aux douze phases, le scan retourne No Bet. Vous n'êtes pas payé pour parier. Vous êtes payé pour exécuter correctement.",

  // Auth
  "auth.signin": "Se connecter",
  "auth.signup": "Créer un compte",
  "auth.email": "Email",
  "auth.password": "Mot de passe",
  "auth.enterDesk": "ENTRER DANS LE DESK",
  "auth.createAccount": "CRÉER UN COMPTE",
  "auth.tagline": "Pas de clarté = NO BET",
  "auth.welcome": "Bienvenue au desk.",
  "auth.checkEmail": "Compte créé. Vérifiez votre email pour confirmer, puis connectez-vous.",
  "auth.failed": "Échec de l'authentification",

  // Scan
  "scan.metaTitle": "Console de scan — NODE_47",
  "scan.badge": "Desk de scan des marchés",
  "scan.title1": "SCAN.",
  "scan.title2": "VALIDATE.",
  "scan.title3": "PROCEED.",
  "scan.subtitle": "Scanner discipliné des marchés football. Signaux structurels, détection de pièges, exécution propre uniquement.",
  "scan.planRequired": "Forfait requis",
  "scan.planRequiredBody": "Activez un plan en USDT (TRC20) pour lancer un scan.",
  "scan.viewPlans": "Voir les forfaits",
  "scan.accessGranted": "ACCÈS AUTORISÉ",
  "scan.expires": "Expire",
  "scan.consoleHeader": "> Console de scan",
  "scan.remaining": "scans restants",
  "scan.today": "Aujourd'hui",
  "scan.tomorrow": "Demain",
  "scan.dayAfter": "J+2",
  "scan.scanning": "SCAN EN COURS…",
  "scan.locked": "VERROUILLÉ",
  "scan.dailyLimit": "LIMITE QUOTIDIENNE ATTEINTE",
  "scan.runScan": "[ LANCER LE SCAN ]",
  "scan.loadDemo": "Charger un scan démo (aperçu UI)",
  "scan.demoLoaded": "Scan démo chargé — aperçu uniquement, aucun quota utilisé",
  "scan.phases": "> PHASE 0 → filtre temporel… PHASE 1 → signaux structurels… PHASE 5 → détection de pièges…",
  "scan.waiting": "En attente d'instruction",
  "scan.waitingBody": "Choisissez une date cible et appuyez sur [ LANCER LE SCAN ]. Le desk filtre les marchés et renvoie les match cards et top picks du jour.",
  "scan.complete": "Scan terminé ·",
  "scan.left": "scan(s) restant(s) aujourd'hui",
  "scan.failed": "Le scan a échoué",

  // Subscribe
  "sub.badge": "FORFAITS D'ACCÈS",
  "sub.title": "Activer le desk",
  "sub.subtitle": "Payez en USDT (TRC20). Tous les forfaits offrent 2 scans par jour.",
  "sub.activeUntil": "expire le",
  "sub.dayAccess": "jours d'accès",
  "sub.expired": "Délai expiré",
  "sub.timeLeft": "Temps restant pour finaliser le paiement",
  "sub.expiredToast": "Délai de paiement expiré. Veuillez sélectionner à nouveau un plan.",
  "sub.step1": "Étape 1",
  "sub.step1Body1": "Envoyez",
  "sub.step1Body2": "via le réseau",
  "sub.step1Body3": "à l'adresse ci-dessous.",
  "sub.wallet": "Wallet USDT TRC20",
  "sub.scanOrCopy": "Scannez ou copiez l'adresse",
  "sub.networkOnly": "Réseau : TRC20 uniquement",
  "sub.step2": "Étape 2",
  "sub.step2Body": "Collez le hash de transaction. Le desk le valide manuellement.",
  "sub.txid": "Hash de transaction (TXID)",
  "sub.expiredBtn": "DÉLAI EXPIRÉ — RESÉLECTIONNEZ UN PLAN",
  "sub.submit": "SOUMETTRE POUR VALIDATION",
  "sub.submitted": "Paiement soumis. En attente de validation.",
  "sub.submitFailed": "Échec de la soumission",
  "sub.requests": "> Vos demandes de paiement",
  "sub.approved": "Approuvé",
  "sub.rejected": "Rejeté",
  "sub.pending": "En attente",
  "sub.note": "Note :",
  "sub.loginRequired": "Connectez-vous pour souscrire à un forfait.",
  "sub.currentPlan": "Forfait actuel",
  "sub.alreadyActive": "Vous avez déjà ce forfait actif — pas besoin de vous reconnecter.",
  "sub.subscribeCta": "S'abonner",
  "sub.viewMode": "Vous consultez les forfaits. Cliquez sur S'abonner pour passer à l'achat.",
  "sub.compareTitle": "Comparer les forfaits",
  "sub.compareCol.feature": "Caractéristique",
  "sub.compareCol.duration": "Durée",
  "sub.compareCol.price": "Prix",
  "sub.compareCol.scans": "Scans / jour",
  "sub.compareCol.savings": "Avantage",
  "sub.compareCol.bestFor": "Idéal pour",
  "sub.bestFor.1d": "Tester le desk en un jour",
  "sub.bestFor.3d": "Couvrir un weekend complet",
  "sub.bestFor.7d": "Une semaine de marchés",
  "sub.bestFor.1m": "Trader régulier sur 30 jours",
  "sub.tooltip.1d": "Accès 24h, 2 scans/jour. Idéal pour tester sans engagement.",
  "sub.tooltip.3d": "3 jours d'accès — 17% d'économie vs forfait journalier.",
  "sub.tooltip.7d": "7 jours d'accès — équilibre prix/durée le plus populaire.",
  "sub.tooltip.1m": "30 jours d'accès — meilleur tarif au jour, ~1.17 USDT/jour.",
  "sub.savings.none": "—",
  "sub.savings.17": "−17%",
  "sub.savings.50": "−50%",
  "sub.savings.42": "−42%",
  "sub.pricePerDay": "/ jour",
  "sub.resumed": "Reprise de votre sélection — finalisez votre paiement.",

  // History
  "hist.title": "HISTORIQUE DES SCANS",
  "hist.empty": "Aucun scan pour l'instant",

  // Admin
  "admin.deskTitle": "ADMIN DESK",
  "admin.accessDenied": "Accès refusé",
  "admin.accessDeniedBody1": "L'Admin Desk est réservé aux opérateurs avec le rôle",
  "admin.accessDeniedBody2": ". Votre compte n'a pas accès.",
  "admin.return": "Retour au desk",
  "admin.users": "Utilisateurs",
  "admin.activeSubs": "Abonnements actifs",
  "admin.scansToday": "Scans aujourd'hui",
  "admin.scansTotal": "Scans totaux",
  "admin.tabUsers": "Utilisateurs",
  "admin.tabPayments": "Paiements",
  "admin.searchPlaceholder": "Rechercher par email, nom ou ID utilisateur…",
  "admin.noUsers": "Aucun utilisateur",
  "admin.thUser": "Utilisateur",
  "admin.thSub": "Abonnement",
  "admin.thScans": "Scans (aujourd'hui / total)",
  "admin.thRole": "Rôle",
  "admin.thActions": "Actions",
  "admin.until": "jusqu'au",
  "admin.none": "aucun",
  "admin.manage": "Gérer",
  "admin.pending": "Demandes en attente",
  "admin.queueClear": "File d'attente vide",
  "admin.optionalNote": "Note optionnelle pour l'utilisateur…",
  "admin.approve": "Approuver · accorder",
  "admin.reject": "Rejeter",
  "admin.recentDecisions": "Décisions récentes",
  "admin.manageUser": "GÉRER UN UTILISATEUR",
  "admin.subscription": "Abonnement",
  "admin.subActive": "ACTIF · jusqu'au",
  "admin.subInactive": "INACTIF",
  "admin.days": "jours",
  "admin.grantExtend": "Accorder / Prolonger",
  "admin.revoke": "Révoquer",
  "admin.scansLimit": "Scans aujourd'hui (limite : 2)",
  "admin.setCount": "Définir",
  "admin.resetZero": "Remettre à 0",
  "admin.scanHelp": "Mettez à 0 pour donner à l'utilisateur des scans neufs aujourd'hui, ou à 2 pour bloquer les scans restants.",
  "admin.role": "Rôle",
  "admin.currently": "Actuellement :",
  "admin.adminLabel": "admin",
  "admin.userLabel": "utilisateur",
  "admin.revokeAdmin": "Révoquer admin",
  "admin.grantAdmin": "Accorder admin",
  "admin.cantChangeSelf": "Vous ne pouvez pas changer votre propre rôle admin.",

  // ScanCards
  "cards.scanOutput": "> Sortie du scan",
  "cards.match": "match",
  "cards.matches": "matches",
  "cards.topPick": "top pick",
  "cards.topPicks": "top picks",
  "cards.topPicksTitle": "Top Picks",
  "cards.banker": "Banker",
  "cards.score": "Score",
  "cards.stake": "Mise",
  "cards.noStructured": "Aucune carte structurée détectée",
  "cards.oddsRating": "Rating cotes",
  "cards.movement": "Mouvement",
  "cards.lineup": "Composition",
  "cards.reason": "Raison",
};

const en: Dict = {
  // Common
  "common.loading": "Loading…",
  "common.close": "Close",
  "common.refresh": "Refresh",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.copy": "Copy",
  "common.copied": "Wallet copied",

  // NavBar
  "nav.active": "ACTIVE",
  "nav.plans": "Plans",
  "nav.about": "About",
  "nav.plansShort": "Plans",
  "nav.scan": "Scan",
  "nav.history": "History",
  "nav.admin": "Admin",
  "nav.signin": "Sign in",
  "nav.signup": "SIGN UP",
  "nav.signout": "Sign out",
  "nav.console": "Scan console",
  "nav.adminDesk": "Admin desk",
  "nav.refreshAccess": "Refresh my access",
  "nav.statusActive": "active",
  "nav.statusNoSub": "no sub",
  "nav.until": "Until",
  "nav.accessResynced": "Access re-synced",
  "nav.subActiveUntil": "Subscription active until",
  "nav.adminConfirmed": "Admin access confirmed",
  "nav.noActiveSub": "No active subscription",
  "nav.refreshFailed": "Refresh failed",

  // About
  "about.eyebrow": "ABOUT NODE_47",
  "about.title1": "A scanning desk,",
  "about.title2": "not an oracle.",
  "about.lede": "NODE_47 is a football market analysis engine. It scans the day's fixtures, applies twelve strict filtering phases — timing, odds, market movement, lineup, bookmaker pricing, trap detection — and returns only what survives. Everything else is silently rejected.",
  "about.s1.title": "What the app does",
  "about.s1.body": "You pick a target date (today, tomorrow, or D+2) and run a scan. The engine aggregates market signals, runs them through its twelve validation phases, then returns structured match cards and the day's top picks, each with a conviction score and — when the read is exceptionally clean — a banker. If nothing holds, the scan returns No Bet. Silence is also an answer.",
  "about.s2.title": "The twelve phases",
  "about.s2.body": "Time filter, structural signals, odds movement, lineup quality, bookmaker pricing, trap detection, cross-market consistency, final validation. No fabricated value, no forced intuition. If a phase fails, the fixture is dropped.",
  "about.s3.title": "Discipline over volume",
  "about.s3.body": "Two scans per day, for everyone. One for early kickoffs, one for the later card. Scan scarcity is deliberate: it forces selection over constant broadcasting.",
  "about.s4.title": "Payment and access",
  "about.s4.body": "Access via plans paid in USDT on the Tron network (TRC20). Durations range from one day to one month. If you renew before expiry, your remaining time is preserved: the new duration is added on top of your current expiry date.",
  "about.s5.title": "What NODE_47 is not",
  "about.s5.body": "It is not financial advice, it is not an instruction. NODE_47 is an analytical instrument — your decisions remain yours. The service is restricted to adults in jurisdictions where gambling is legal.",
  "about.ctaTitle": "Ready to open the desk?",
  "about.ctaBody": "Activate a USDT TRC20 plan and run your first scan in minutes.",

  // Footer
  "footer.tagline": "Scan. Validate. Proceed. The disciplined football market filtering engine for sharp traders.",
  "footer.product": "PRODUCT",
  "footer.account": "ACCOUNT",
  "footer.methodology": "Methodology",
  "footer.faq": "FAQ",
  "footer.signin": "Sign in",
  "footer.signup": "Create account",
  "footer.rights": "All rights reserved.",
  "footer.disclaimer": "Analysis tool — not financial advice, not an instruction. Gambling restricted to 18+.",

  // Landing
  "landing.metaTitle": "NODE_47 — The market whispers. We listen.",
  "landing.masthead": "NODE_47 — VOL. I · ISSUE 01",
  "landing.svp": "SCAN · VALIDATE · PROCEED",
  "landing.eyebrow": "— A bookmaker trader's desk",
  "landing.heroPart1": "The market",
  "landing.heroWhispers": "whispers",
  "landing.heroPart2": ".",
  "landing.heroPart3": "We listen.",
  "landing.lede": "A disciplined scanning desk for football markets. Twelve phases. No noise. No fabricated value.",
  "landing.openDesk": "OPEN THE DESK →",
  "landing.viewPlans": "VIEW PLANS",
  "landing.usdtLine": "· USDT TRC20 · 2 SCANS / DAY · FROM $2",
  "landing.pricing": "// PRICING",
  "landing.pricingTitle": "Choose your plan",
  "landing.pricingSub1": "All plans include",
  "landing.pricingSub2": "2 scans / day",
  "landing.pricingSub3": "Payment",
  "landing.pricingSub4": "USDT TRC20",
  "landing.pricingSub5": "via Binance.",
  "landing.signupCta": "SIGN UP →",
  "landing.notes": "NOTES & QUERIES",
  "landing.notesTitle": "For your consideration.",
  "landing.method": "// METHODOLOGY",
  "landing.methodTitle1": "Twelve phases.",
  "landing.methodTitle2": "No fabricated value.",
  "landing.methodBody": "Each scan goes through twelve filters: timing, odds, market movement, lineup, bookmaker pricing, trap detection. If a fixture doesn't pass, it's rejected. Silence is also an answer.",

  // FAQ
  "faq.q1": "Why only two scans per day?",
  "faq.a1": "Discipline is the product. Two scans force you to choose your moments — one for the early kickoffs, one for the later card. More scans dilute attention.",
  "faq.q2": "How is payment handled?",
  "faq.a2": "USDT on the Tron network (TRC20), via Binance, TronLink or any compatible wallet. Verification is automatic and on-chain. A manual fallback by our desk completes anything the chain doesn't resolve within 24h.",
  "faq.q3": "What happens if I renew before expiry?",
  "faq.a3": "Your remaining time is preserved. The new duration is added on top of your current expiry — never lost.",
  "faq.q4": "Are the picks guaranteed to win?",
  "faq.a4": "No. NODE_47 is an analytical instrument, not an oracle. It filters markets through a strict protocol — your decisions remain yours alone.",
  "faq.q5": "Why are some scans empty?",
  "faq.a5": "By design. If no fixture survives the twelve phases, the scan returns No Bet. You're not paid to bet. You're paid to execute correctly.",

  // Auth
  "auth.signin": "Sign in",
  "auth.signup": "Create account",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.enterDesk": "ENTER DESK",
  "auth.createAccount": "CREATE ACCOUNT",
  "auth.tagline": "No clarity = NO BET",
  "auth.welcome": "Welcome to the desk.",
  "auth.checkEmail": "Account created. Check your email to confirm, then sign in.",
  "auth.failed": "Authentication failed",

  // Scan
  "scan.metaTitle": "Scan console — NODE_47",
  "scan.badge": "Market Scanning Desk",
  "scan.title1": "SCAN.",
  "scan.title2": "VALIDATE.",
  "scan.title3": "PROCEED.",
  "scan.subtitle": "Disciplined football market scanner. Structural signals, trap detection, and clean execution only.",
  "scan.planRequired": "Plan required",
  "scan.planRequiredBody": "Activate a USDT (TRC20) plan to run a scan.",
  "scan.viewPlans": "View plans",
  "scan.accessGranted": "ACCESS GRANTED",
  "scan.expires": "Expires",
  "scan.consoleHeader": "> Scan Console",
  "scan.remaining": "scans left",
  "scan.today": "Today",
  "scan.tomorrow": "Tomorrow",
  "scan.dayAfter": "D+2",
  "scan.scanning": "SCANNING…",
  "scan.locked": "LOCKED",
  "scan.dailyLimit": "DAILY LIMIT REACHED",
  "scan.runScan": "[ RUN SCAN ]",
  "scan.loadDemo": "Load Demo Scan (preview UI)",
  "scan.demoLoaded": "Demo scan loaded — preview only, no quota used",
  "scan.phases": "> PHASE 0 → time filter… PHASE 1 → structural signals… PHASE 5 → trap detection…",
  "scan.waiting": "Awaiting instruction",
  "scan.waitingBody": "Choose a target date and press [ RUN SCAN ]. The desk filters markets and returns the day's match cards and top picks.",
  "scan.complete": "Scan complete ·",
  "scan.left": "scan(s) left today",
  "scan.failed": "Scan failed",

  // Subscribe
  "sub.badge": "ACCESS PLANS",
  "sub.title": "Activate the desk",
  "sub.subtitle": "Pay in USDT (TRC20). All plans grant 2 scans per day.",
  "sub.activeUntil": "expires",
  "sub.dayAccess": "-day access",
  "sub.expired": "Window expired",
  "sub.timeLeft": "Time left to complete payment",
  "sub.expiredToast": "Payment window expired. Please select a plan again.",
  "sub.step1": "Step 1",
  "sub.step1Body1": "Send",
  "sub.step1Body2": "via the",
  "sub.step1Body3": "network to the address below.",
  "sub.wallet": "USDT TRC20 Wallet",
  "sub.scanOrCopy": "Scan or copy the address",
  "sub.networkOnly": "Network: TRC20 only",
  "sub.step2": "Step 2",
  "sub.step2Body": "Paste the transaction hash. The desk validates it manually.",
  "sub.txid": "Transaction hash (TXID)",
  "sub.expiredBtn": "WINDOW EXPIRED — RESELECT A PLAN",
  "sub.submit": "SUBMIT FOR VALIDATION",
  "sub.submitted": "Payment submitted. Awaiting validation.",
  "sub.submitFailed": "Submission failed",
  "sub.requests": "> Your payment requests",
  "sub.approved": "Approved",
  "sub.rejected": "Rejected",
  "sub.pending": "Pending",
  "sub.note": "Note:",
  "sub.loginRequired": "Sign in to subscribe to a plan.",
  "sub.currentPlan": "Current plan",
  "sub.alreadyActive": "You already have this plan active — no need to sign in again.",
  "sub.subscribeCta": "Subscribe",
  "sub.viewMode": "You're browsing plans. Click Subscribe to proceed to checkout.",
  "sub.compareTitle": "Compare plans",
  "sub.compareCol.feature": "Feature",
  "sub.compareCol.duration": "Duration",
  "sub.compareCol.price": "Price",
  "sub.compareCol.scans": "Scans / day",
  "sub.compareCol.savings": "Savings",
  "sub.compareCol.bestFor": "Best for",
  "sub.bestFor.1d": "Trying the desk for a day",
  "sub.bestFor.3d": "Covering a full weekend",
  "sub.bestFor.7d": "A full week of markets",
  "sub.bestFor.1m": "Regular traders over 30 days",
  "sub.tooltip.1d": "24h access, 2 scans/day. Perfect to try with no commitment.",
  "sub.tooltip.3d": "3-day access — 17% savings vs daily plan.",
  "sub.tooltip.7d": "7-day access — most popular price/duration balance.",
  "sub.tooltip.1m": "30-day access — best per-day rate, ~1.17 USDT/day.",
  "sub.savings.none": "—",
  "sub.savings.17": "−17%",
  "sub.savings.50": "−50%",
  "sub.savings.42": "−42%",
  "sub.pricePerDay": "/ day",
  "sub.resumed": "Resuming your selection — finalize your payment.",

  // History
  "hist.title": "SCAN HISTORY",
  "hist.empty": "No scans yet",

  // Admin
  "admin.deskTitle": "ADMIN DESK",
  "admin.accessDenied": "Access denied",
  "admin.accessDeniedBody1": "The Admin Desk is restricted to operators with the",
  "admin.accessDeniedBody2": " role. Your current account does not have access.",
  "admin.return": "Return to desk",
  "admin.users": "Users",
  "admin.activeSubs": "Active subs",
  "admin.scansToday": "Scans today",
  "admin.scansTotal": "Scans total",
  "admin.tabUsers": "Users",
  "admin.tabPayments": "Payments",
  "admin.searchPlaceholder": "Search by email, name, or user id…",
  "admin.noUsers": "No users",
  "admin.thUser": "User",
  "admin.thSub": "Subscription",
  "admin.thScans": "Scans (today / total)",
  "admin.thRole": "Role",
  "admin.thActions": "Actions",
  "admin.until": "until",
  "admin.none": "none",
  "admin.manage": "Manage",
  "admin.pending": "Pending requests",
  "admin.queueClear": "Queue clear",
  "admin.optionalNote": "Optional note for the user…",
  "admin.approve": "Approve · grant",
  "admin.reject": "Reject",
  "admin.recentDecisions": "Recent decisions",
  "admin.manageUser": "MANAGE USER",
  "admin.subscription": "Subscription",
  "admin.subActive": "ACTIVE · until",
  "admin.subInactive": "INACTIVE",
  "admin.days": "days",
  "admin.grantExtend": "Grant / Extend",
  "admin.revoke": "Revoke",
  "admin.scansLimit": "Scans today (limit: 2)",
  "admin.setCount": "Set count",
  "admin.resetZero": "Reset to 0",
  "admin.scanHelp": "Set to 0 to give the user fresh scans for today, or to 2 to block remaining scans.",
  "admin.role": "Role",
  "admin.currently": "Currently:",
  "admin.adminLabel": "admin",
  "admin.userLabel": "user",
  "admin.revokeAdmin": "Revoke admin",
  "admin.grantAdmin": "Grant admin",
  "admin.cantChangeSelf": "You can't change your own admin role.",

  // ScanCards
  "cards.scanOutput": "> Scan Output",
  "cards.match": "match",
  "cards.matches": "matches",
  "cards.topPick": "top pick",
  "cards.topPicks": "top picks",
  "cards.topPicksTitle": "Top Picks",
  "cards.banker": "Banker",
  "cards.score": "Score",
  "cards.stake": "Stake",
  "cards.noStructured": "No structured cards detected",
  "cards.oddsRating": "Odds Rating",
  "cards.movement": "Movement",
  "cards.lineup": "Lineup",
  "cards.reason": "Reason",
};

const dictionaries: Record<Locale, Dict> = { fr, en };

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function detectInitial(): Locale {
  if (typeof window === "undefined") return "fr";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (stored === "fr" || stored === "en") return stored;
  } catch {}
  const nav = (typeof navigator !== "undefined" ? navigator.language : "fr") || "fr";
  return nav.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("fr");

  // Hydrate from storage / browser on mount
  useEffect(() => {
    setLocaleState(detectInitial());
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
      document.documentElement.setAttribute("lang", l);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      document.documentElement.setAttribute("lang", locale);
    } catch {}
  }, [locale]);

  const t = useCallback(
    (key: string) => {
      const dict = dictionaries[locale];
      return dict[key] ?? dictionaries.en[key] ?? key;
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

export function useT() {
  return useI18n().t;
}
