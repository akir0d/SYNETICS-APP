# Dernier Bastion 2.9.0

## Le pont aérien

Pour jouer directement à **La chute du Refuge**, touchez cinq fois le titre en moins de trois secondes et choisissez **Bataille**. Cette partie utilise le profil d’essai. Le défi **Siège** de l’accueil conserve ses cinq vagues indépendantes.

La défense commence quand vous franchissez la porte sud. La jauge en haut de l’écran indique la solidité de la porte nord, le nombre de gardes en ligne et votre temps de défense. Les coups au contact du rempart font baisser la jauge. Toutes les trente secondes, la horde accélère et frappe plus fort. Les premières vagues ajoutent des rangs jusqu’à 644 silhouettes simultanées, ou 364 en mode Éco. Les rangs se reforment à l’arrière.

Les boutons **Nord** et **Ouest** vous dirigent vers deux lieux différents. Glissez sur le terrain pour reprendre la main. Chaque poste garde séparément le travail déjà fait quand vous quittez son cercle.

- **Nord · Réparer** se trouve devant la porte. La première réparation prend quatre secondes, les suivantes sept. Une réparation restaure jusqu’à 12,5 % de la solidité maximale de la porte et rapporte une charge. Vous pouvez en conserver six.
- **Ouest · Armer** se trouve à côté du passage menant à la piste. Restez quatre secondes pour activer la tourelle. Son voyant passe au vert. Après la brèche, elle tire sur les zombies qui s’approchent de la sortie du camp. Elle ne vise pas le Bélier. Une seule activation suffit et rapporte une charge.
- La première intervention sur chaque poste donne cinq secondes de secours en plus. Vous pouvez consacrer tout votre temps au nord ou faire le détour pour protéger la retraite. Une onde près du rempart dégage la première ligne. Gardez une charge pour la fuite. Chaque seconde gagnée ajoute cinq points à votre bilan.

Le passage ouest est ouvert aux civils, au joueur et aux poursuivants. Les chevrons jaunes indiquent le chemin vers l’héliport. Le cercle de défense est centré sur le H. Une fois le Bélier vaincu et les huit secondes de défense cumulées, les civils arrivés à temps embarquent. Pendant le décollage, la caméra suit l’hélicoptère. Quand vous reprenez la main, filez aux urgences.

Deux gardes tombent à mesure que le rempart se dégrade. Les survivants se replient quand la porte passe sous 15 %. À zéro, le mirador tombe. La horde traverse la brèche de part et d’autre de l’épave. Rejoignez les civils après la percée. Le délai des secours commence à ce moment et dure de 24 à 34 secondes selon le nombre de postes activés. Si le relais est détruit pendant les secours, le mirador ouest s’effondre à son tour.

Les cinématiques des miradors se passent avec **Passer**. Activez **Animations réduites** pour garder la caméra sur votre personnage. Le Bélier arrive de l’extérieur au moment de l’extraction.

Le déplacement normal suffit pour sortir des cercles rouges. Le bouton d’esquive et son raccourci ont été retirés. Tirez parti de la recharge rapide, de l’onde et du soin. Ces trois commandes restent disponibles en bas de l’écran.

La musique originale **Les derniers feux** accompagne la bataille scénarisée. Le Siège indépendant conserve son thème. Pour régénérer la boucle de 60 secondes, lancez `python3 compose27.py` depuis la racine du projet avec NumPy, SciPy et FFmpeg installés. Les fichiers audio sont déjà inclus pour une reconstruction normale.

## Historique de la version 2.6

## Français et anglais

Touchez **FR** ou **EN** en haut de l’accueil. Le premier lancement se fait en français. Pendant une partie, ouvrez **Pause → Réglages → Langue** ou **Pause → Settings → Language**. Vous pouvez revenir au français à tout moment. Le choix reste sur l’appareil si le stockage local est disponible. La campagne et l’Exploration partagent cette préférence et gardent leurs propres sauvegardes.

La version anglaise utilise **The Valley** pour la Vallée, **The Shelter** pour le Refuge, **Siege** pour le Siège et **Sandbox** pour l’Exploration. Le titre du jeu et les noms des personnages sont conservés. Les traductions sont intégrées et fonctionnent hors ligne.

Pour corriger un texte, modifiez sa traduction dans `en26.json`. Gardez les clés françaises et le même nombre de symboles § dans le même ordre pour les valeurs variables. `lang26.js` gère les textes de l’interface et la préférence de langue. Exécutez `python3 pack_lang.py` puis `python3 build.py`. Le premier script réintègre les traductions dans les deux éditions, y compris celle sans Exploration. Les messages du tout premier chargement sont dans `assets/public/index.html`.

Les essais de cette version ont couvert les écrans principaux, le changement de langue en cours de partie, le journal, le combat au Refuge et les cinq vagues du Siège dans Chromium. Il reste à relire les combinaisons de messages rares et à valider l’installation sur des appareils Android.

## Performances en 2.5

Ouvrez **Réglages → Graphismes**. Le jeu garde le profil choisi sur cet appareil.

| Profil | Plafond | Utilisation |
| --- | --- | --- |
| Éco | 30 i/s | Ombres allégées, définition limitée et moins de particules. À privilégier sur batterie. |
| Équilibré | 30 i/s | Conserve les effets de nuit avec une cadence limitée. |
| Fluide | 60 i/s | Favorise la réactivité et adapte la définition à la charge. |

Les anciens réglages Économie et Adaptatifs correspondent respectivement à Éco et Fluide. La valeur « En jeu » correspond à la dernière moyenne disponible pendant environ 1,5 seconde de jeu actif. Elle apparaît après quelques secondes. Les valeurs 30 et 60 indiquent des plafonds. Le nombre d’images effectivement affichées dépend de l’appareil.

Dans la vallée, les zombies utilisent désormais un rendu groupé des pièces animées. Le jeu réutilise les transformations et transfère uniquement la partie active des principaux groupes de particules. Pendant les grandes vagues, les ombres sont recalculées moins souvent. La pause, les menus et le passage en arrière-plan suspendent la boucle de rendu. Le mode photo redessine la scène à la demande.

La fiche **testbrief.md** donne les mesures obtenues dans Chromium et un protocole pour comparer consommation et fluidité sur Android.

## Combats et dégâts en 2.4

En Alerte rouge, la brume se teinte de rouge et les lueurs sur les côtés du camp alternent. En graphismes adaptatifs, un halo au sol aide à repérer les coureurs et les brutes de nuit. Les grenades et les mines produisent un souffle circulaire, des projections et de la fumée. Plusieurs impacts peuvent rester visibles ensemble.

Dans les camps, une jauge indique l’état des murs et des bâtiments touchés. Une structure qui fume est endommagée. Les flammes signalent un état critique et ne causent aucun dégât supplémentaire. Les bâtiments conservent leur pourcentage de vie lors de la reprise. Quand un bâtiment s’effondre, approchez-vous des ruines pour connaître le coût de la réparation. En bataille au Refuge, les destructions concernent la mission en cours.

Dans les options, **Graphismes → Éco** limite les effets en cas de ralentissements. **Animations réduites → Oui** coupe les nouvelles explosions animées et les basculements des bâtiments. Les dégâts restent identiques. Les effets suivent les ralentis de la bataille et s’arrêtent pendant la pause.

## Journal du camp en 2.3

**Pause → Journal du camp** est accessible dès les premières récoltes. Après les trois premiers objectifs, l’onglet **Défis** de la boutique ouvre le même journal. Un point doré sur la pause signale une prime disponible.

### Valider une journée

Chaque camp propose trois défis. Une fois le cycle jour et nuit actif, les nouvelles sélections incluent un défi de défense. Les défis se renouvellent à minuit selon la date locale de l’appareil. Les nuits du jeu ne changent pas la date du journal. Un retour en arrière de l’horloge ne remet pas les compteurs à zéro.

Touchez le montant à droite de chaque objectif terminé pour récupérer les gemmes, puis **Bonus des trois défis** avant minuit pour recevoir 10 gemmes supplémentaires. Les deux camps ont chacun leurs primes. La première validation de la date fait progresser la collection commune d’une journée. Une journée manquée ne retire rien.

### Succès et tenues

Les douze succès utilisent le meilleur résultat enregistré dans un seul camp. Le profil commun conserve les primes encaissées et les meilleurs résultats. Les anciennes statistiques comptent dès l’ouverture du camp correspondant. Le nombre de caisses de nuit et les primes en Alerte rouge commencent à être comptés en 2.3. Les commandes et les nuits parfaites déjà enregistrées sont prises en compte.

| Jours validés | Tenue | Équipement visible |
| --- | --- | --- |
| 3 | Balise | Radio et insigne de secours |
| 7 | Givre | Lunettes bleues et casque audio |
| 14 | Braise | Masque respiratoire et visière teintée |

Sélectionnez **Tenues → Porter** pour changer de tenue. Les caractéristiques du personnage restent identiques. Les tenues déjà obtenues figurent aussi dans la boutique. En version privée, touchez cinq fois le titre à l’accueil, activez **Camp complet**, puis choisissez la vallée ou la ville pour essayer les trois tenues sans attendre. Utilisez **Pause → Exploration → Quitter les tests** pour retrouver la campagne.

### Compatibilité

Le jeu complète les listes de défis incomplètes de la 2.2 en conservant les objectifs, la progression et les primes déjà reçues pour la date en cours. Les tenues du journal se gagnent à partir des journées validées dans la version 2.3. Rejouer le tutoriel, lancer le siège ou jouer en Exploration ne donne aucun avantage à la campagne principale.

Cette version est réservée aux essais privés. Les essais de jouabilité ont été réalisés dans Chromium, avec simulation de dates et de compteurs pour les objectifs de long terme. Les tests Android sur appareil physique restent à effectuer.

## Économie et défense en 2.2

**Le marché** accepte les commandes par lots de douze produits livrés personnellement à l’étal. Après le premier dépôt, le montant de la prime reste fixe. Si au moins deux produits différents atteignent trois unités chacun, la caisse reçoit un supplément de 60 % de la prime, arrondi à la pièce supérieure. Vous pouvez terminer la commande avec un seul produit pour toucher la prime simple. La pause indique où en est la commande. Les commandes commencées dans l’ancienne version gardent leur compteur, mais seuls les produits déposés depuis la mise à jour comptent pour la variété.

**Les chantiers** conservent leurs prix. Les premières récompenses sont inchangées jusqu’au quatrième objectif. Ensuite, les primes diminuent pour donner plus d’importance aux ventes et aux décisions de construction. Le panneau du chantier indique les pièces manquantes.

**Au crépuscule**, consultez les effectifs des trois vagues, le nombre d’éliminations à atteindre et la prime. Une caisse de secours devient disponible à chaque vague. La première est accessible dès le début. Une caisse oubliée reste disponible et doit être ouverte avant la suivante. Entre les largages, le compte à rebours laisse le temps de choisir entre défendre la position et se replier. Les sprinteurs ont les yeux orange et se penchent vers l’avant dans la vallée.

**Garde** est le mode par défaut, y compris au déclenchement automatique de la nuit. **Alerte rouge** se choisit pour une seule nuit à partir de la deuxième. Les ennemis sont plus nombreux ou plus résistants. Gagnez les trois étoiles sans K.O. pour tripler la prime en pièces. Un K.O. annule cette prime en Alerte rouge. Il ne vous empêche pas de gagner les étoiles ni le fragment de Tesla.

**La Bobine Tesla** se débloque définitivement à la troisième nuit à trois étoiles. Ces nuits peuvent être espacées. L’arme reste acquise si vous l’aviez déjà obtenue en 2.1. Les nuits commencées avant la mise à jour gardent leurs objectifs jusqu’au matin.

## Premiers pas en 2.1

À la création d’un camp dans la vallée, Iris appelle depuis la tour nord. La caméra montre la barricade, puis le camp. Touchez **Passer** ou appuyez sur Échap pour prendre les commandes immédiatement. En mode Animations réduites, les deux cadrages sont fixes. Le temps de jeu reste arrêté pendant l’introduction.

- Touchez **Y aller** pour rejoindre le lieu indiqué. Un glissement rend la main. Les consignes d’Iris suivent les récoltes, les livraisons, la caisse et les ressources qui manquent au chantier.
- Touchez le portrait d’Iris ou ouvrez **Pause → Carnet de la première nuit** pour consulter les huit étapes. La croix du conseil le masque. Vous pouvez réactiver les conseils depuis le carnet jusqu’au premier lever du soleil.
- Après la première réparation de la palissade, touchez **Préparer la nuit** pour choisir votre équipement. Le cycle jour et nuit reste automatique. La radio donne à nouveau accès à la préparation si vous avez fermé le message.
- La nuit, récupérez les trois caisses de secours. Entre deux largages et après la dernière caisse, la commande **Repli** permet de retourner au point de départ du camp. Glissez pour interrompre le trajet. Le repli ne protège pas des attaques.

**Sauvegarde existante** — L’écran titre donne accès à **Guide → Rejouer le tutoriel**. L’exercice démarre dans une vallée temporaire. Pour revenir, utilisez **Pause → Quitter l’exercice**. Les gains du tutoriel rejoué ne sont pas transférés au camp principal. Une nouvelle campagne conserve ses gains.

Cette version est destinée aux essais privés. Elle conserve le menu Exploration. L’option `--sans-tests` retire ce menu et garde le tutoriel. La reconstruction produit un APK et un HTML. L’archive ne contient pas de projet Gradle ni de bundle AAB.

## Version 2.0.0

## Sauvegarde locale

Le jeu garde une seconde copie locale des dernières données enregistrées pour chaque camp et pour le profil. Si le fichier principal est illisible, la copie prend le relais au démarrage. Effacer les données de l’application supprime les deux copies. Cette protection ne remplace pas une sauvegarde externe.

## Son et musique

Le camp de la vallée, le Refuge, les nuits et les batailles ont chacun un thème instrumental en boucle. Les transitions se font en fondu. Le jeu utilise une banque de seize effets sonores. Les grognements sont spatialisés selon la position des zombies. Les volumes de la musique et des effets se règlent séparément dans **Pause → Réglages**. Sur navigateur, touchez l’écran pour activer le son.

Les cinq fichiers Ogg sont inclus dans le dossier `assets/public/audio`. Pour les recréer, lancez `python3 compose20.py` dans le dossier du projet avec NumPy, SciPy et FFmpeg incluant libvorbis. Cette opération facultative remplace les fichiers Ogg. Le jeu fonctionne hors connexion.

## Personnages et photo

Le héros porte un équipement de marche, une lampe frontale et un foulard mobile. Les jambes sont articulées, les tirs ont du recul et la foulée des civils suit leur déplacement. Les zombies présentent plusieurs variantes de tenue et de visage. Dans le menu de pause du camp, ouvrez le mode photo et zoomez jusqu’à 4,5×.

## Défi du siège

Touchez **Siège** sur l’écran titre. Chaque partie commence avec un fusil, deux charges et trois bâtiments de 48 PV. Survivez à cinq vagues et éliminez les zombies avant la fin du temps imparti. Si les trois bâtiments tombent ou si vous êtes mis hors de combat, le défi se termine. La dernière vague est menée par le Bélier.

Entre deux vagues, choisissez deux charges supplémentaires, une hausse de cadence ou une réparation de 18 PV par bâtiment encore debout et endommagé. Les ruines restent au sol. Le choix déclenche la vague suivante. Vous marquez 200 points par vague terminée, 5 par seconde entière restante, 10 par zombie éliminé, 25 par recharge parfaite et 250 pour le Bélier. Une victoire ajoute 3 points par PV de bâtiment restant. Le record est local. Quitter interrompt la tentative sans modifier l’avancement de la campagne.

Les paragraphes ci-dessous décrivent les versions successives. Les règles de la campagne du Refuge sont distinctes de celles du défi.

## Bataille du Refuge en 1.7.0

### Défendre ou abandonner un bâtiment

Après la brèche, les zombies peuvent attaquer le dépôt, l’infirmerie et le relais. La jauge au-dessus du bâtiment montre sa résistance. Touchez son nom pour concentrer le tir sur ses assaillants à portée. Le nom devient vert. Un deuxième appui annule la priorité. Utilisez aussi l’onde en vous approchant à moins de six mètres des attaquants.

Si tous les assaillants tombent pendant les secours et que vous êtes à moins de douze mètres, vous gagnez une charge et 100 points, une seule fois par bâtiment. Quand la jauge tombe à zéro, les murs et la toiture s’effondrent. Les gravats sont franchissables. Les dégâts sont limités à la bataille. Les constructions permanentes des deux camps restent intactes.


### Commandes de combat

Pour un essai, touchez cinq fois le titre à l’accueil et sélectionnez **Bataille**. Les commandes de combat apparaissent à partir des remparts. Le chapitre en campagne utilise les mêmes règles.

- **Fusil et recharge rapide** — Le chargeur contient huit cartouches. Quand le curseur passe sur le jaune et que le bouton indique « Touche ! », touchez le chargeur ou appuyez sur R. Le chargeur se remplit immédiatement et les quatre tirs suivants infligent le double de dégâts. Une seule tentative est possible par chargeur. Si vous manquez le créneau, la recharge automatique de 1,9 seconde se poursuit. Chaque réussite vaut 25 points.
- **Réserve commune** — Vous commencez avec une charge et chaque poste tenu vous en fournit une. Les deux commandes partagent un délai de récupération de 1,6 seconde. Un soin à pleine santé ou une onde sans cible conserve la charge.
- **Onde (F)** — L’onde inflige quatre points de dégâts dans un rayon de huit mètres pendant la défense et de six mètres après la brèche. Elle repousse aussi les assaillants proches. Si le Bélier est à portée pendant la préparation de son attaque, elle interrompt aussi la frappe.
- **Soin (H)** — Une charge rend jusqu’à 35 points de vie.
- **Bélier** — Le fusil cible en priorité ce colosse de 16 PV dès qu’il est à portée. Le cercle rouge marque le point d’impact. Quittez la zone ou interrompez la frappe. Une frappe subie retire jusqu’à deux secondes de défense sur la piste. Éliminer le Bélier rapporte 250 points si vous avez tenu un poste, guidé un civil, sécurisé la piste, utilisé une onde ou réussi une recharge. Ses attaques remplacent les spores pendant cette phase.

Le bilan détaille vos recharges réussies, vos ondes et vos soins. Le plafond de gemmes en campagne reste inchangé. Les essais et les répétitions ne rapportent aucune gemme de campagne.

## Lumière, décors et mode photo de la version 1.6.0

Pour voir le changement de lumière, touchez cinq fois le titre à l’accueil, puis entrez dans la **Vallée** en mode Exploration. Dans **Pause → Exploration**, sélectionnez le jour 2 et **Crépuscule**. Il reste environ 16 secondes avant la pluie. La même commande existe en ville. Les essais utilisent des sauvegardes séparées de la campagne.

- **Cycle de lumière.** Le ciel, les ombres et la brume évoluent à l’aube et au crépuscule. La pluie assombrit le sol et forme des cercles à la surface. Les traces de pas disparaissent progressivement. Le rythme des vagues reste inchangé.
- **Vallée.** Des fanions, des caisses de secours et des guirlandes délimitent le camp. Sur la route au sud, cherchez les voitures chargées de bagages et la fumée des moteurs. Les accessoires sont décoratifs. La collecte de ferraille reste disponible aux mêmes endroits.
- **Refuge.** Le marquage du poste de contrôle, les devantures abîmées, les pneus sur le bitume et les feux de circulation racontent l’évacuation. Le halo du générateur est atténué, sa zone de protection reste identique. Les indications de travaux éloignées s’effacent pendant les vagues.
- **Performances.** Dans les réglages, Éco réduit la définition et supprime notamment les faisceaux, la fumée, les feuilles et les impacts de pluie. Animations réduites coupe les déplacements des particules météo et stabilise les balises.

### Cadrer une capture

En vallée ou en ville, ouvrez **Pause → Mode photo**. Le jeu reste en pause. Glissez horizontalement pour tourner autour du personnage et verticalement pour ajuster l’inclinaison. Les boutons **−** et **+** ajustent le zoom. Touchez la valeur centrale pour revenir au cadrage initial.

Touchez **Masquer** ou une zone vide, puis faites une capture d’écran avec votre appareil. Touchez la scène pour retrouver les commandes. La croix ou la touche Échap ramène au menu de pause. Sur ordinateur, la molette ajuste le zoom et la barre d’espace masque les commandes. Le mode photo ne sauvegarde aucune image automatiquement. Il est indisponible pendant la bataille scénarisée, qui utilise sa propre caméra.

## Arsenal et ciblage de la version 1.5.0

Dans **Pause → Arsenal**, touchez une arme pour consulter ses caractéristiques à son niveau actuel. Touchez ensuite **Équiper** pour changer d’arme. Les armes et leurs améliorations sont communes aux deux cartes de campagne. En ville et après l’ouverture de la porte nord en vallée, le bouton sous la carte ou la touche **R** ouvre directement l’arsenal. Vous pouvez aussi changer votre arme depuis les préparatifs de nuit. La bataille scénarisée du Refuge conserve son propre fusil et ses chargeurs.

Le tir reste automatique. Touchez brièvement un zombie actif pour le viser en priorité pendant huit secondes. L’anneau jaune indique votre cible et l’étiquette montre ses points de vie. Si la cible est hors de portée, vous continuez à tirer sur les autres ennemis. Touchez de nouveau la cible ou un endroit vide pour annuler. Glissez pour vous déplacer tout en gardant la cible. La pause arrête le compte à rebours. La sélection de la cible est temporaire et se réinitialise à la fermeture du jeu.

| Arme | Quand l’utiliser | Comment l’obtenir |
| --- | --- | --- |
| Fusil | Contre un ennemi résistant. Un tir sur quatre inflige le double de dégâts. | Arme de départ |
| Fusil à pompe | Face à un groupe proche. Jusqu’à quatre cibles dans un éventail, avec une poussée supplémentaire sur les ennemis légers. | Armurerie niveau 3 |
| Arbalète | Dans un passage étroit. Un carreau peut atteindre trois ennemis alignés. | Armurerie niveau 5 |
| Bobine Tesla | Contre un groupe dispersé. La décharge saute deux fois. Chaque saut fait au plus 4,25 m et perd 22 % de dégâts. | Trois nuits à trois étoiles |

En ville, l’armurerie s’appelle le poste de commandement. La fiche de l’arsenal indique les conditions d’acquisition et ne débite rien. Les achats et les améliorations se font au bâtiment.

Pour gagner un fragment du plan de la Bobine Tesla, tenez jusqu’à l’aube, atteignez le quota de zombies et ouvrez les trois caisses de secours pendant la même nuit. Les nuits parfaites déjà enregistrées sont prises en compte à l’ouverture du camp correspondant. Le bilan distingue les éliminations avec l’arme du personnage du total de la défense. Les ennemis spéciaux ont de nouveaux attributs visibles à distance.

Pour tout essayer, utilisez **Exploration → Camp complet → Vallée**. Les quatre armes sont disponibles. Choisissez **Pause → Exploration → Jour 5 → Aube**, puis **Radio → Passer à la nuit → Changer** et sélectionnez une arme. Les essais restent séparés de votre campagne.

## Nouveautés de la version 1.4.0

- **Chantiers.** Arrêtez-vous dans le cercle, puis touchez le bouton jaune **Chantier** ou appuyez sur **E**. La fiche indique ce qui reste à livrer, le stock disponible et le solde prévu. Si les ressources manquent, vous pouvez verser les pièces disponibles ou livrer les matériaux séparément. Chaque contribution est enregistrée. Lorsque tout est réuni, **Terminer** prélève le reste et achève les travaux.
- **Étal.** Le personnage dépose les produits ordinaires. Les matériaux réservés aux travaux restent dans le sac. Pour les vendre aussi, touchez **Gérer les matériaux**, puis la ligne du matériau choisi. La quantité est indiquée avant le dépôt.
- **Déplacement.** Le guidage essaie un trajet plus large en cas de blocage. Glissez pour diriger votre personnage en continu.
- **Équipement.** Quand l’avance à la nuit est disponible, ouvrez **Radio → Passer à la nuit**. Choisissez les grenades ou les mines. Ce choix est mémorisé. Pendant la vague, touchez le bouton en bas à droite ou utilisez **G**. Une grenade vise le zombie le plus proche dans un rayon de 13 mètres. Une mine se pose à vos pieds et se déclenche au passage de la horde. Vous partez avec deux charges et la deuxième caisse vous en donne une autre.
- **Nuits.** Le cycle de cinq nuits commence par la meute, puis viennent les sprinteurs sous la pluie, le Hurleur, le Cracheur et le Mutant. Les appels du Hurleur attirent deux sprinteurs. Sortez des cercles rouges du Cracheur avant l’impact. Le Mutant utilise les deux attaques. Éliminer le Hurleur ou le Cracheur rapporte 450 points, le Mutant en rapporte 1 000. Les options Économie et Animations réduites désactivent la pluie.

Pour affronter rapidement le Mutant, entrez en **Exploration** avec le camp complet, choisissez **Vallée**, puis **Pause → Exploration**. Sélectionnez le jour 5 et **Aube**. Ouvrez ensuite la radio pour choisir votre équipement et lancer la nuit.

## La chute du Refuge

La première arrivée en ville déclenche la bataille. Si votre ville existe déjà, ouvrez **Pause → Rejouer la bataille** en ville. Vous pouvez aussi la lancer depuis **Exploration → Bataille**. Le bouton **Passer l’intro** saute le trajet du pick-up et vous donne la main à l’entrée du Refuge.

1. Franchissez la porte sud. Glissez sur le terrain ou touchez **Y aller**. Un mouvement manuel rend la main. Le personnage se défend automatiquement.
2. Réparez la porte nord et armez la tourelle ouest dans l’ordre souhaité. La première intervention à chaque poste prend quatre secondes et ajoute cinq secondes de secours. Retournez au nord pour gagner du temps.
3. Rejoignez les six civils. Une fois la jauge remplie, le civil part vers la piste. Le jeu guide vers le plus proche. Vous pouvez changer de direction pour aller en chercher un autre.
4. Abattez le Bélier et cumulez huit secondes dans la zone de l’hélicoptère avant la fin du compte à rebours. Seuls les civils guidés et arrivés près de l’appareil peuvent embarquer. Si la piste est perdue, personne ne monte à bord.
5. Repliez-vous aux urgences. Pendant les secours, les cercles rouges annoncent les spores toxiques. Sortez de la zone avant qu’elle se remplisse. Éviter la zone rapporte 50 points.

La campagne continue même si vous manquez l’évacuation. La première bataille rapporte jusqu’à 12 gemmes en fonction du résultat et ajoute les civils évacués à votre total. La répétition permet de battre votre record sans modifier votre progression. Le record des essais est distinct. Une bataille interrompue en fermant complètement l’application peut reprendre depuis le début.

## Progression

Les trois premières primes de la vallée totalisent 19 pièces. Les ventes financent les premières constructions. Les prix de chantier existants et les contributions déjà versées sont conservés. Une prime plus élevée récompense chaque cinquième objectif. Une fois les matériaux livrés, le guidage peut proposer une récolte, une livraison ou un passage en caisse si vous manquez de pièces.

Après cinq objectifs en vallée ou sept en ville, apportez vous-même douze produits à l’étal. Chaque lot complet donne une prime en caisse qui s’ajoute à la vente. Consultez la pause ou la radio pour suivre votre commande. Les livraisons du porteur et les constructions gratuites en mode test ne chargent pas cette commande.

Les ventes sont comptabilisées avant la fin des animations. Les livraisons en cours vers l’étal et les paniers partiellement servis sont pris en compte lors de la sauvegarde. Les gains passifs hors ligne sont réduits. La radio se charge en 20 points et la prime de terrain donne deux pièces par récolte ou élimination pendant vingt secondes.

## Exploration privée

Sur l’écran d’accueil, touchez cinq fois le titre **Dernier Bastion** en moins de trois secondes. En pleine partie, faites le même geste sur le titre **Pause** du menu de pause.

1. Réglez les quatre interrupteurs. Par défaut, le camp est construit, les quatre armes sont disponibles, les pièces et gemmes sont illimitées et les chantiers sont gratuits. Activez l’invincibilité si vous le souhaitez.
2. Choisissez **Vallée**, **Ville** ou **Bataille** pour appliquer ces réglages. La bataille rejoue la chute du Refuge. Pour tester vos premiers chantiers, désactivez **Camp complet** avant de choisir la carte.
3. En exploration, le badge **TEST** apparaît près du bouton de pause. Ouvrez **Pause → Exploration** pour changer de carte. Hors bataille, choisissez un jour de 1 à 99 puis touchez **Aube**, **Crépuscule** ou **Nuit**.
4. Touchez **Quitter les tests** dans ce menu pour revenir à l’accueil de la campagne. Les sauvegardes des camps de test sont séparées de la campagne et de celles de l’autre configuration de camp. La bataille ne remplace aucune de ces sauvegardes.

Gardez cet APK pour vos essais. Toute personne connaissant le geste peut accéder au menu. Aucune connexion ni clé secrète n’est requise.

## Jouer

Sur Android, installez `Dernier-Bastion-2.9.0.apk` directement sur la version 1.0.0, 1.1.0, 1.2.0, 1.2.1, 1.3.0, 1.4.0, 1.5.0, 1.6.0, 1.7.0, 2.0.0, 2.1.0, 2.2.0, 2.3.0, 2.4.0, 2.5.0, 2.6.0, 2.7.0 ou 2.8.0 fournie précédemment. Le nom de paquet et le certificat sont identiques. Ne désinstallez pas la version précédente pour conserver les données locales. La version 0.27.1 utilise un identifiant distinct. Si vous venez de cette version, la nouvelle application démarre avec un camp vierge et les deux applications peuvent cohabiter.

Sur ordinateur, ouvrez `Dernier-Bastion-2.9.0.html` (ou `Dernier-Bastion.html` après reconstruction) dans un navigateur récent compatible WebGL 2 avec l’accélération graphique activée. La partie est conservée dans le stockage local du navigateur. Les sauvegardes Android et ordinateur sont indépendantes. Le mode privé, le nettoyage des données ou un changement d’emplacement du fichier peuvent rendre la sauvegarde inaccessible.

- Glissez sur le terrain ou utilisez les flèches, ZQSD ou WASD.
- Touchez **Y aller** pour rejoindre l’objectif. Un appui sur le terrain interrompt le trajet. Restez près des ressources pour les récolter.
- Touchez la carte ou appuyez sur **M** pour rejoindre un lieu. Touchez le sac pour voir son contenu.
- Commencez par le potager, l’étal puis la caisse. La boutique et les contrats se débloquent après ces trois objectifs. Le journal est disponible dès le départ dans la pause.
- Ouvrez la pause pour arrêter la simulation. Les réglages permettent de modifier le son, le cadrage et la qualité du rendu. Le mode Éco réduit la définition et la fréquence de calcul des ombres.
- L’éclair correspond à un bonus disponible en quantité limitée chaque jour. Aucun paiement ni visionnage de publicité n’est nécessaire.

## La radio et les défis

- Dans les réglages, choisissez Proche, Large ou Panorama. Large est le nouveau cadrage par défaut. Il montre environ 28 % de largeur supplémentaire à hauteur du personnage.
- Les récoltes, les ventes et les zombies éliminés chargent la radio. À 20 points, choisissez un bonus temporaire. Éclaireur augmente la vitesse, Prime de terrain rapporte des pièces et Secours restaure la santé et réduit les dégâts. Le compte à rebours s’arrête pendant les pauses.
- Après sept objectifs, touchez l’horloge ou la radio pour avancer directement jusqu’à la nuit. Le cycle naturel continue si vous préférez attendre. Le personnage reste à sa position au déclenchement de la vague.
- Une étoile récompense la survie jusqu’à l’aube, une autre le nombre de zombies éliminés, et la dernière les trois caisses de secours bleues. Chaque étoile rapporte une gemme, avec un maximum de trois par nuit. Le premier bilan comprend également la tenue d’éclaireur et les douze gemmes de bienvenue. Touchez l’objectif pour rejoindre la prochaine caisse ou déplacez-vous manuellement. Les caisses rendent 18 PV et rapportent 250 points chacune sans encombrer le sac.
- Enchaînez les éliminations en moins de quatre secondes et terminez sans K.O. pour améliorer votre record local. Retrouvez le dernier bilan dans la radio.
- La sauvegarde nocturne conserve le temps, les ennemis de la vague, les bonus et le score en cours. Si vous importez une ancienne partie en pleine nuit, le jeu estime la part de la vague restante à partir du temps enregistré.

## Graphismes de la version 1.1.0

Le camp possède de nouveaux chemins, des traces de pas, des flaques, un périmètre de quarantaine et une ambulance à l’abandon. Les zombies derrière le barrage annoncent le danger. Ils sont décoratifs et disparaissent lorsque vous ouvrez la porte nord. Les combats suivent le rythme habituel. Le chapitre en ville bénéficie d’un revêtement de sol spécifique.

Les silhouettes, les visages et la démarche des zombies ont été retravaillés. La lumière chaude du feu contraste avec les ombres bleues de la nuit. Le mode Éco coupe les nappes de brume animée et les particules supplémentaires. La réduction des animations fige les nouvelles balises et les silhouettes du barrage.

## Contenu de l’archive

Cette édition repart des fichiers compilés de l’APK fourni. Les noms de nombreuses variables du moteur sont abrégés. L’archive ne contient ni le projet Gradle d’origine ni les sources TypeScript d’avant compilation.

- `assets/public/index.html` contient la structure des écrans et le démarrage.
- `assets/public/edition.css` contient le nouveau style, y compris les mises en page pour mobile et ordinateur.
- `assets/public/assets/index-DANPV-fW.js` contient le moteur et la logique du jeu remis en forme. Recherchez `function definitive()` pour la carte, le guidage, les menus et le décor. Les fonctions `paintCamp`, `paintRefuge` et `woodlandTree` dessinent les sols et les arbres. La fonction `atmosphere` anime les effets et les silhouettes. Les fonctions `resumeWave`, `checkpoint`, `supplyTick`, `radioCard` et `reportCard` gèrent la reprise nocturne, les caisses et les défis. La classe `pW` contient la bataille. Les méthodes `initTactics`, `quickLoad`, `aid`, `enterRam` et `tacticalTick` gèrent les commandes et le Bélier. Recherchez `missionPoint`, `rally`, `sporesTick` et `zq` pour les objectifs et le bilan. Les fonctions `YT`, `marketItem` et `jT` gèrent les primes et le guidage de chantier. Les fonctions `workPage`, `contribute` et `sellStock` traitent les dépôts. Les fonctions `threatTick`, `kitTick` et `rainfall` gèrent les adversaires spéciaux, l’équipement et la pluie. Les fonctions `armCard`, `onCrosshair`, `focused`, `salvo`, `electricArc` et `mutations` gèrent l’arsenal, le ciblage, les tirs et les attributs visuels des ennemis spéciaux. Les fonctions `weatherLight`, `weatherFrame`, `asphalt16`, `openLens` et `displayLens` gèrent le cycle de lumière, les animations, la chaussée et le mode photo.
- `base.apk` est le fichier original fourni, utilisé comme conteneur Android. Les fichiers DEX restent inchangés.
- `icons` contient les différentes tailles de l’icône Android. `icons.py` permet de les régénérer avec CairoSVG si nécessaire.

## Reconstruire

Depuis le dossier extrait, lancez `python3 build.py` avec Python 3.10 ou plus récent. La bibliothèque standard suffit. Le dossier `dist` reçoit le HTML autonome et l’APK non signé. Pour développer sur une adresse locale, lancez `python3 -m http.server 4123 --bind 127.0.0.1 --directory assets/public` et ouvrez `http://127.0.0.1:4123/`.

Pour retirer le menu avant diffusion, utilisez `python3 build.py --sans-tests`. Le dossier `dist-public` reçoit le HTML et l’APK non signé. Pour cette variante, la compilation utilise le moteur et la feuille de style conservés dans `normal/`. Reportez-y aussi vos futures modifications du moteur et de la feuille de style. Les autres fichiers sont communs aux deux versions. Remplacez `dist` par `dist-public` dans la commande de signature ci-dessous pour cette variante.

Le script est spécifique à l’APK d’origine. Il vérifie son empreinte avant de le reconstruire. L’application générée utilise l’identifiant `com.dernierbastion.jeu.monde` et le code de version 290. Choisissez votre propre identifiant et votre clé pérenne avant toute diffusion publique. Une nouvelle signature empêche de mettre à jour sur place l’APK livré. La clé privée de cette compilation n’est pas incluse dans l’archive.

Avec les outils de compilation Android et votre propre magasin de clés, signez puis vérifiez le paquet.

```sh
apksigner sign --ks mon-magasin.p12 --out Dernier-Bastion.apk dist/non-signe.apk
apksigner verify --verbose --print-certs Dernier-Bastion.apk
```

## Vérifications et limites

Les tests Chromium ont couvert les premières récoltes et ventes, plusieurs chantiers, l’interruption d’un trajet, la sauvegarde, la reprise, les options, un passage à la nuit et l’introduction du Refuge. Le scénario de fin a été déclenché séparément pour vérifier son affichage. Les tests de la version 1.2.0 incluent la reprise en pleine nuit, les trois cadrages, les bonus, les bilans et les quinze trajets vers les caisses sur chacune des deux cartes, en environnement de test. La version 1.2.1 a été testée dans Chromium avec des appuis tactiles simulés, des passages entre les deux cartes, le lancement de la bataille et le retour à une campagne dont le solde et l’objectif étaient connus. Pour la version 1.3.0, les simulations ont couvert les onze premiers objectifs en vallée, les primes de marché, une bataille sans intervention, une évacuation de trois civils, une évacuation complète, la pause, la reprise des commandes et une répétition sans nouveau gain de campagne. Pour la version 1.4.0, des simulations dans Chromium ont couvert les onze premiers objectifs, les versements partiels, les matériaux réservés, l’esquive, les cinq types de nuit, la reprise avec une mine posée et une évacuation complète en exploration. Pour la version 1.5.0, les simulations dans Chromium ont vérifié les quatre armes sur des groupes de cibles, le ciblage tactile, les préparatifs de nuit, la reprise avec la nouvelle arme et le déblocage de la récompense sur des bilans de test à deux et trois étoiles. Pour la version 1.6.0, les essais ont couvert le cadrage au toucher, le retour au jeu avec conservation du temps et de la position, les réglages graphiques, le passage du crépuscule à la pluie et le scénario du Refuge. Pour la version 1.7.0, les essais dans Chromium ont couvert les deux postes, le trajet des six civils, la pause en cours de recharge, la recharge rapide, l’interruption de la frappe, la destruction des trois bâtiments, la défense du dépôt, le décollage, le repli et le bilan. En version 2.0.0, les essais Chromium ont couvert les cinq vagues, la défaite par destruction des trois bâtiments, la conservation du record, le retour au camp, les volumes, la pause, les thèmes du jour, de la nuit et du siège, la restauration après corruption simulée du JSON, les six évacuations et la fuite finale. La version 2.1 a été testée dans Chromium avec un camp neuf, une première nuit complète, le repli, les conseils masqués puis réactivés et le retour à la campagne après un exercice. Voir testbrief.md pour les vérifications sur téléphone. La campagne entière reste à tester en conditions réelles. L’APK a fait l’objet de contrôles du manifeste, de l’alignement, des ressources et des signatures. Aucun téléphone Android n’était connecté pour tester l’installation ou les performances matérielles.
