# القرآن المرتّب · Quran Chrono

**Lecteur du Coran en arabe, français et anglais.** Choisissez Hafs ou Warsh, puis parcourez les 480 huitièmes de l’ordre chronologique proposé ou les 604 pages du Mushaf. Le lecteur conserve les repères de navigation au changement de lecture.

[Introduction](#introduction) · [Installer](#demarrage) · [Contribuer](CONTRIBUTING.md) · [Sources et licences](THIRD_PARTY.md) · [MIT](LICENSE)

L’application est un site statique utilisable hors connexion après installation. Cette édition ne contient aucun corpus de hadiths. Elle inclut la lecture facilitée et thématique, le défilement, la recherche, les traductions, le contexte de la Sîra et le suivi de la Khatma. Les préférences et la progression sont enregistrées dans le navigateur.

**Warsh en bêta pour le Tajwid** — La coloration est automatique et désactivée par défaut. Elle doit encore faire l’objet d’une relecture spécialisée.

<a id="introduction"></a>
## Introduction

Louange à Allah qui a révélé le Livre à Son serviteur de manière progressive et étalée dans le temps, afin d'affermir le cœur du Prophète ﷺ et celui de ses nobles Compagnons, de bâtir solidement la personnalité islamique et de répondre aux événements et aux réalités de la vie. Que la paix et les bénédictions soient sur celui qui fut envoyé comme miséricorde pour les mondes, ainsi que sur sa famille et l'ensemble de ses Compagnons.

Allah le Très-Haut dit : « Et Nous avons fragmenté le Coran afin que tu le récites aux gens avec lenteur, et Nous l'avons fait descendre graduellement. » [Al-Isrâ' : 106]

Et Il dit, Gloire à Lui : « Ceux qui ont mécru disent : ‹ Pourquoi n'a-t-on pas fait descendre sur lui le Coran en une seule fois ? › Il en est ainsi afin que Nous affermissions par lui ton cœur, et Nous l'avons récité posément. » [Al-Furqân : 32]

Le Livre d'Allah est un océan sans rivage et une source intarissable. Il renferme : « Le récit de ce qui vous a précédés, l'annonce de ce qui viendra après vous et le jugement de ce qui vous sépare. Il est la parole décisive, nullement frivole. Quiconque l'abandonne par orgueil, Allah le brise ; quiconque cherche la guidée ailleurs qu'en lui, Allah l'égare. Il est la corde solide d'Allah, le Rappel plein de sagesse et le droit chemin. C'est lui que les passions ne sauraient détourner, que les langues ne sauraient altérer, qui ne s'use point à force d'être répété, dont les merveilles ne s'épuisent jamais et dont les savants ne se rassasient point. Quiconque parle selon lui dit vrai ; quiconque juge selon lui est équitable ; quiconque agit selon lui est récompensé ; et quiconque y appelle est guidé vers un droit chemin. »

### Entre « l'ordre de la plénitude » et « l'ordre de la construction »

Ce projet n'a nullement vocation à se substituer à l'ordre du Mushaf sur lequel la Communauté s'est accordée à l'unanimité, qu'elle s'est transmis de génération en génération et selon lequel elle récite le Coran d'Orient en Occident. Il existe en effet une distinction fondamentale entre **la lecture de récitation et d'adoration**, qui suit l'ordre du Mushaf, et **la lecture de méditation et de réflexion**, qui permet d'explorer des angles supplémentaires de compréhension et d'assimilation.

J'ai récemment découvert une distinction précieuse formulée par le chercheur en sciences coraniques Dr Mohammad al-Nubani, qui résume cette vision avec justesse : il distingue **l'ordre de la plénitude** — celui du Mushaf, pour saisir la législation et la voie dans leur forme achevée — et **l'ordre de la construction** — celui de la révélation, pour comprendre les étapes de la formation, de la purification des âmes, de la pédagogie progressive et de l'édification.

Dès lors, ce travail ne prétend ni à une percée révolutionnaire ni à une méthode inédite ; il constitue plutôt une modeste tentative de raviver des sens et des repères qui allaient de soi dans la conscience de la première génération — celle qui a respiré l'atmosphère de la Révélation, en a accompagné la descente et en a vécu le pouls instant après instant — avant que leur éclat ne s'estompe dans notre conscience contemporaine avec l'éloignement dans le temps, l'oubli du contexte historique et la distance qui nous sépare de la langue et de l'éloquence du Coran.

Les Compagnons et leurs successeurs, dans leur grande majorité, connaissaient assurément au sujet de quelle circonstance et pour quelle raison chaque sourate et chaque verset avaient été révélés. Ainsi, ʿAbd Allah ibn Masʿûd (qu'Allah l'agrée) déclare dans Sahîh al-Bukhârî :

> « Par Celui en dehors de Qui il n'est point de divinité, aucun verset du Livre d'Allah n'a été révélé sans que je sache au sujet de qui et où il a été révélé. Et si je savais qu'un homme plus savant que moi au sujet du Livre d'Allah se trouvait en un lieu accessible aux montures, je m'y rendrais aussitôt. »

Et la Mère des Croyants, ʿÂ'isha (qu'Allah l'agrée), met en lumière la sagesse éducative et législative de cette progressivité lorsqu'un homme d'Irak l'interrogea sur l'agencement du Coran ; elle répondit, comme le rapporte Sahîh al-Bukhârî :

> « Quel mal y a-t-il à lire telle partie avant telle autre ? Ce qui a été révélé en premier, c'est une sourate du Mufassal où il est question du Paradis et de l'Enfer. Puis, une fois les gens revenus vers l'islam, le licite et l'illicite furent révélés. Si la première injonction révélée avait été : ‹ Ne buvez pas de vin ›, ils auraient dit : ‹ Nous ne délaisserons jamais le vin ! › Et s'il avait été révélé d'emblée : ‹ Ne commettez pas l'adultère ›, ils auraient dit : ‹ Nous ne délaisserons jamais l'adultère ! › »

Au fil des siècles, des générations de savants se sont succédé au service du Livre d'Allah sous tous ses aspects : graphie et vocalisation, tajwid et lectures, explication du vocabulaire rare, grammaire et mise en lumière de son éloquence, étude des circonstances de la révélation, distinction du mecquois et du médinois, de l'abrogeant et de l'abrogé, et exégèse. Dans le domaine de la compréhension et de l'interprétation, l'imam al-Shâtibî (qu'Allah lui fasse miséricorde) a énoncé une règle méthodologique d'or en ces termes :

> « Les sourates médinoises doivent être comprises à la lumière des sourates mecquoises ; de même, les sourates mecquoises doivent être lues les unes à la lumière des autres, et les médinoises les unes à la lumière des autres, selon leur ordre de révélation, sans quoi la compréhension ne saurait être juste. La preuve en est que le sens du discours médinois repose le plus souvent sur le mecquois, tout comme ce qui est venu plus tard dans chacun des deux repose sur ce qui l'a précédé, ainsi que l'établit l'induction : qu'il s'agisse d'expliciter ce qui était global, de spécifier ce qui était général, de restreindre ce qui était absolu, de détailler ce qui ne l'était pas encore ou de parachever ce dont l'achèvement n'était pas encore apparu. »

En application de cette règle, d'éminents savants et chercheurs contemporains — tels que le cheikh ʿAbd al-Rahmân Hasan Habannaka al-Maydânî, Muhammad ʿIzzat Darwaza et d'autres — ont entrepris d'expliquer le Coran selon l'ordre de la révélation, afin d'en tirer des leçons et des enseignements et de dévoiler les subtilités qui apparaissent lorsque l'on garde présent à l'esprit le parcours de la Révélation et l'évolution du discours coranique.

### Pour un renouvellement vivant de la méditation du Coran

On pourrait se demander : pourquoi ne pas se contenter de ces admirables commentaires ? En réalité, chaque lecteur vit une rencontre personnelle et vivante avec le Livre d'Allah, avec ce qui jaillit dans son esprit et sa conscience de signes et de significations propres lorsqu'il aborde le texte directement. Cette application est donc une invitation ouverte à **« fouiller » le Coran** (*tathwîr al-Qur'ân*), c'est-à-dire à en extraire les trésors et à en faire vibrer les sens dans l'âme — expression noble employée par le grand savant de la Communauté, ʿAbd Allah ibn Masʿûd (qu'Allah l'agrée), dans cette parole authentique : « Fouillez le Coran, car il renferme la science des premiers et des derniers. »

Certains pourraient craindre que suivre l'ordre chronologique de la révélation ne relève d'une démarche purement intellectuelle, voire d'un rationalisme froid d'inspiration orientaliste. En réalité, rien n'en est plus éloigné : c'est une expérience **spirituelle et émotionnelle** profonde qui remue l'âme et éveille la sensibilité. Songez par exemple à la résonance de la parole du Très-Haut : « Aujourd'hui, J'ai parachevé pour vous votre religion » [Al-Mâ'ida : 3] lorsqu'on la lit parmi les derniers passages révélés — on y perçoit la tonalité de l'accomplissement et le murmure d'un adieu annonçant la proximité du départ du noble Messager ﷺ. Songez aussi à l'émotion que laisse **sourate An-Nasr** lorsqu'elle clôt le parcours de la Révélation juste après **sourate At-Tawba** — également surnommée la sourate du Châtiment pour sa fermeté et sa solennité — : après cette gravité, les nuages de la rigueur se dissipent devant l'annonce d'une victoire éclatante, d'un secours manifeste et de l'entrée en masse des gens dans la religion d'Allah.

On pourrait également objecter : ne suffit-il pas à celui qui médite le Coran de consulter les circonstances de la révélation (*asbâb an-nuzûl*) pour saisir ces significations ? En vérité, la connaissance des circonstances de la révélation, malgré son immense importance et son rôle dans la compréhension, apporte des éclairages ponctuels sur des situations isolées ; elle ne remplace pas **la vision globale et unifiée** qui révèle la trajectoire d'ensemble de la formation et de l'architecture du Coran. Une fois cette conscience globale ancrée dans l'âme du lecteur, il peut alors appliquer cette même approche à l'intérieur d'une seule sourate pour en suivre le rythme de révélation et la progression du discours.

### Pourquoi cette application ?

Si ces sciences et ces notions font partie des connaissances établies chez les savants et les étudiants en sciences coraniques, elles demeurent absentes de la conscience du grand public, et même de nombreux lecteurs assidus qui mémorisent parfois le Livre d'Allah. C'est de là qu'est née l'idée de cette application : être un pont qui rapproche ces significations des cœurs, répondre au désir de croyants et de croyantes dont l'âme aspire à une méthode reliant les versets à leur contexte vivant, et ouvrir une porte vers la découverte de sciences majeures souvent méconnues — circonstances de la révélation, mecquois et médinois, abrogeant et abrogé, et pédagogie de la progressivité.

Il n'échappe pas au lecteur averti que de nombreuses sourates — notamment les plus longues — ont été révélées de façon fractionnée sur plusieurs années, ce qui rend l'attribution d'un point chronologique unique et définitif à chaque sourate ou verset matière à examen et à effort d'interprétation. De là proviennent la diversité des récits rapportés des Compagnons et la variété des avis des exégètes. À titre d'exemple, Muhammad ʿIzzat Darwaza présente dans son commentaire des choix particuliers concernant certaines sourates comme Ar-Raʿd, Al-Hajj, Al-Insân, Ar-Rahmân ou Az-Zalzala, qu'il incline à considérer comme mecquoises, tandis que d'autres savants retiennent des avis différents sur divers points.

J'ai choisi de ne pas entrer dans ces arbitrages de détail : par respect des limites de la spécialisation d'une part, et parce que l'examen minutieux de ces points particuliers, malgré sa valeur scientifique, ne modifie guère le tableau d'ensemble et ne porte pas atteinte à l'objectif essentiel de cette expérience. Le but recherché ici est de saisir **la trajectoire générale de la Révélation** et de transmettre l'esprit de la construction coranique au cœur du lecteur et de l'étudiant, plutôt que de trancher définitivement sur la datation exacte de chaque verset et de chaque sourate.

### Une invitation à un voyage renouvelé… et une première pierre vers un horizon plus vaste

Voici une invitation adressée à chaque lecteur pour accompagner le Coran dans un voyage intellectuel et spirituel sans cesse renouvelé : revivre l'itinéraire de la Révélation et en relier les étapes dans son esprit et sa conscience, non pas une seule fois, mais au fil de lectures répétées qui, par la grâce d'Allah, porteront pour fruits une compréhension plus profonde, des pensées vivantes et des résolutions sincères — commençant par la réforme de soi, puis rayonnant pour susciter un élan lucide dans l'action collective et la réalité de la Communauté.

Cette vision n'a pas vocation à s'arrêter aux seuls arabophones : elle aspire tout particulièrement, et en tout premier lieu, à offrir cette expérience à celles et ceux qui souhaitent lire le Coran dans une autre langue, afin de leur donner une porte d'entrée cohérente et inspirante pour comprendre son message, sa progressivité et la logique de son édification.

Cette application n'est que **la première pierre** d'un projet plus vaste, dont nous demandons à Allah qu'il puisse se compléter à l'avenir par l'intégration des nobles hadiths prophétiques et leur mise en lien avec les grandes étapes de la Sîra prophétique et leur chronologie ; afin que le tableau se révèle pleinement au lecteur et que se rejoignent, dans un même ensemble cohérent, la Révélation récitée, la noble Sunna et le vécu prophétique.

Nous demandons à Allah le Très-Haut, l'Omnipotent, de bénir cet effort, de le rendre purement voué à Sa Noble Face, et d'en faire une clé de bien, de méditation et de renouveau de la miséricorde dans les cœurs et de la sagesse dans les esprits.

<details>
<summary><strong>مقدمة (النص العربي)</strong></summary>

<div dir="rtl" lang="ar">

الحمدُ للهِ الذي أنزلَ على عبدهِ الكتابَ مُنجَّماً على مكثٍ، تثبيتاً لفؤادِ النبيِّ ﷺ وفؤادِ صحابتهِ الكرامِ، وبناءً للشخصيّةِ الإسلاميّةِ بناءً مُحكماً، ومجيباً لنوازلِ الحياةِ ووقائعِها؛ والصلاةُ والسلامُ على المبعوثِ رحمةً للعالمينَ، وعلى آلِهِ وصحبهِ أجمعينَ.

قال تعالى: ﴿وَقُرْآنًا فَرَقْنَاهُ لِتَقْرَأَهُ عَلَى النَّاسِ عَلَىٰ مُكْثٍ وَنَزَّلْنَاهُ تَنزِيلًا﴾ [الإسراء: 106]

وقال سبحانه: ﴿وَقَالَ الَّذِينَ كَفَرُوا لَوْلَا نُزِّلَ عَلَيْهِ الْقُرْآنُ جُمْلَةً وَاحِدَةً ۚ كَذَٰلِكَ لِنُثَبِّتَ بِهِ فُؤَادَكَ ۖ وَرَتَّلْنَاهُ تَرْتِيلًا﴾ [الفرقان: 32]

إنّ كتابَ اللهِ يمٌّ لا ساحلَ له، ومَعينٌ لا ينضبُ عطاؤه؛ فيه «نَبَأُ ما قَبلكم، وخَبَرُ ما بَعدكم، وحُكْمُ ما بَينكم، هو الفَصلُ ليس بالهَزْلِ، مَن تَركَه مِن جَبّارٍ قَصَمَه اللهُ، ومَن ابتَغى الهُدى في غيرِه أضلَّه اللهُ، وهو حَبلُ اللهِ المَتينُ، وهو الذِّكْرُ الحَكيمُ، وهو الصِّراطُ المُستقيمُ، وهو الذي لا تَزيغُ به الأهواءُ، ولا تَلتَبِسُ به الأَلسُنُ، ولا يَخلَقُ عن كَثرةِ الرَّدِّ، ولا تَنقضي عَجائبُه، ولا يَشبَعُ منه العُلماءُ؛ مَن قال به صَدَقَ، ومَن حَكَمَ به عَدَلَ، ومَن عَمِلَ به أُجِرَ، ومَن دَعا إليه هُدِيَ إلى صراطٍ مُستقيمٍ».

### بين «ترتيب الكمال» و«ترتيب البناء»:

لا يُرادُ بهذا المشروعِ أن يكونَ عرضاً بديلاً عن ترتيبِ المصحفِ الشريفِ الذي أجمعتْ عليه الأمّةُ وتناقلتهُ جيلاً بعدَ جيلٍ، وتقرأُ به في مشارقِ الأرضِ ومغاربِها. فثمّةَ فرقٌ أصيلٌ بين **قراءةِ التلاوةِ والتعبّدِ** التي تتبعُ الترتيبَ المصحفيَّ، وبين **قراءةِ التدبّرِ والتفكّرِ** التي يمكنُها تلمُّسُ زوايا إضافيّةٍ للفهمِ والاستيعابِ.

ولقد وقفتُ مؤخّراً على تفريقٍ نفيسٍ للباحثِ في علومِ القرآنِ الدكتورِ محمّد النوبانيّ يختصرُ هذه الرؤيةَ بدقّةٍ؛ إذْ يُميّزُ بين **ترتيبِ الكمالِ**: وهو ترتيبُ المصحفِ لفهمِ التشريعِ والمنهاجِ في صورتِهما المكتملةِ، و**ترتيبِ البناءِ**: وهو ترتيبُ النزولِ، لفهمِ مراحلِ التكوينِ والتزكيةِ والتدرّجِ والبناءِ.

ومن هنا، فإنّ هذا الجهدَ لا يزعمُ لنفسهِ سبقاً ثوريّاً ولا منهجاً مبتدَعاً؛ بل هو محاولةٌ متواضعةٌ لإحياءِ معانٍ وأصولٍ كانتْ حاضرةً بداهةً في وجدانِ الجيلِ الأوّلِ الذي تنفّسَ أجواءَ الوحيِ وعايشَ نزولَهُ وعاشَ نبضَهُ لحظةً بلحظةٍ، ثمّ خَفَتَ وهجُها في وعينا المعاصرِ مع تقادُمِ العهدِ، وغيابِ السياقِ التاريخيِّ، وبُعدِ المسافةِ بيننا وبين لغةِ القرآنِ وبيانِهِ.

لقد كان الصحابةُ والتابعونَ في مجملِهم، غالبَ الظنِّ، يدركونَ السورةَ والآيةَ فيمَ نزلتْ ولِمَ نزلتْ؛ فهذا عبدُ اللهِ بنُ مسعودٍ رضي اللهُ عنه يقولُ في صحيحِ البخاريِّ:

> «والذي لا إلهَ غيرُه، ما نَزَلتْ آيةٌ من كتابِ اللهِ إلّا وأنا أعلَمُ فيمَن نَزَلتْ، وأينَ نَزَلتْ؛ ولو أعلَمُ مكانَ أحدٍ أعلَمَ بكتابِ اللهِ منّي تَنالُه المَطايا لآتيتُه».

وتُجلّي أمُّ المؤمنينَ عائشةُ رضي اللهُ عنها الحكمةَ التربويّةَ والتشريعيّةَ من هذا التدرّجِ حينَ سألَها رجلٌ من أهلِ العراقِ عن تأليفِ القرآنِ، فقالتْ، كما وردَ في صحيحِ البخاريِّ:

> «ما يَضُرُّكَ أيَّهُ قَرَأتَ قبلُ؟ إنّما نَزَلَ أوّلُ ما نَزَلَ منه سورةٌ من المُفَصَّلِ، فيها ذِكرُ الجَنّةِ والنّارِ، حتّى إذا ثابَ النّاسُ إلى الإسلامِ نَزَلَ الحَلالُ والحَرامُ؛ ولو نَزَلَ أوّلَ شيءٍ: لا تَشرَبوا الخَمرَ، لَقالوا: لا نَدَعُ الخَمرَ أبداً! ولو نَزَلَ: لا تَزنوا، لَقالوا: لا نَدَعُ الزِّنا أبداً!».

وعلى امتدادِ القرونِ، تتالتْ أفواجُ العلماءِ خدمةً لكتابِ اللهِ من كلِّ وجهٍ: رسماً وضبطاً، وتجويداً وقراءاتٍ، وشرحاً لغريبِ ألفاظِهِ، وإعراباً وتجليةً لبلاغتِهِ، وتحريراً لأسبابِ نزولِهِ، وتمييزاً لمكّيِّهِ ومدنيِّهِ، وناسخِهِ ومنسوخِهِ، وبياناً لتفسيرِهِ. وفي بابِ الفهمِ والتفسيرِ قرّرَ الإمامُ الشاطبيُّ رحمهُ اللهُ قاعدةً منهجيّةً ذهبيّةً بقولِهِ:

> «المدنيُّ من السورِ ينبغي أن يكونَ منزَّلاً في الفهمِ على المكّيِّ، وكذلك المكّيُّ بعضُهُ مع بعضٍ، والمدنيُّ بعضُهُ على بعضٍ، على حسبِ ترتيبِهِ في التنزيلِ، وإلّا لم يصحَّ؛ والدليلُ على ذلك أنّ معنى الخطابِ المدنيِّ في الغالبِ مبنيٌّ على المكّيِّ، كما أنّ المتأخّرَ من كلِّ واحدٍ منهما مبنيٌّ على متقدّمِهِ، دلّ على ذلك الاستقراءُ؛ وذلك إنّما يكونُ ببيانِ مُجمَلٍ، أو تخصيصِ عمومٍ، أو تقييدِ مُطلَقٍ، أو تفصيلِ ما لم يُفصَّلْ، أو تكميلِ ما لم يَظهَرْ تكميلُهُ».

وتطبيقاً لهذه القاعدةِ سارَ في العصرِ الحديثِ ثُلّةٌ من العلماءِ والباحثينَ الأجلّاءِ، كالشيخِ عبدِ الرحمنِ حسن حبنّكة الميدانيّ، ومحمّد عزّة دروزة، وغيرِهما ممّن اعتنَوا بتفسيرِ القرآنِ وفقَ ترتيبِ النزولِ، لاستخلاصِ الدروسِ والعِبرِ، وكشفِ الدقائقِ التي تلوحُ حينَ نستحضرُ مسارَ التنزيلِ وتطوّرَ الخطابِ القرآنيِّ.

### من أجل تثوير متجدد للقرآن

قد يقولُ قائلٌ: لِمَ لا نكتفي بتلك التفاسيرِ الجليلةِ؟ والواقعُ أنّ لكلِّ قارئٍ تجربتَهُ الحيّةَ مع كتابِ اللهِ معَ ما ينقدحُ في ذهنِهِ ووجدانِهِ من إشاراتٍ ومعانٍ خاصّةٍ حينَ يباشرُ النصَّ بنفسِهِ. فهذا التطبيقُ دعوةٌ مفتوحةٌ إلى **تثويرِ القرآنِ**، أي استخراجِ كنوزِهِ وتحريكِ معانيهِ في النفسِ، وهو المصطلحُ الجليلُ الذي أطلقَهُ حَبرُ الأمّةِ عبدُ اللهِ بنُ مسعودٍ رضي اللهُ عنه فيما صحّ عنهُ بقولِهِ: «ثَوِّروا القُرآنَ؛ فإنّ فيهِ عِلمَ الأوّلينَ والآخِرينَ».

وربّما يتبادرُ إلى الذهنِ أنّ تتبّعَ ترتيبِ النزولِ منحًى عقليٌّ محضٌ، أو نزعةٌ عقلانيّةٌ استشراقيّةٌ باردةٌ؛ والحقُّ أنّهُ أبعدُ ما يكونُ عن ذلك، بل هو تجربةٌ **وجدانيّةٌ وشعوريّةٌ** عميقةٌ تهزُّ الروحَ وتوقظُ الحسَّ. فتأمّلْ مثلاً وقعَ قولِهِ تعالى: ﴿الْيَوْمَ أَكْمَلْتُ لَكُمْ دِينَكُمْ﴾ [المائدة: 3] حينَ تقرؤُها في أواخرِ ما نزلَ من الوحيِ، فتستشعرُ فيهِ نبرةَ التمامِ، وهمسَ الوداعِ المؤذنِ بقربِ رحيلِ الرسولِ الكريمِ ﷺ. وكيفَ يسري في الوجدانِ أثرُ **سورةِ النصرِ** وهي تختتمُ مسيرةَ التنزيلِ بُعَيدَ سورةِ **التوبةِ**، التي عُرفتْ أيضاً بسورةِ العذابِ لشدّتِها وحزمِها، فتنقشعُ بعدَ تلك الرهبةِ سحائبُ الشدّةِ عن بشارةِ فتحٍ عظيمٍ، ونصرٍ مُبينٍ، ودخولِ الناسِ في دينِ اللهِ أفواجاً.

وقد يُقالُ أيضاً: ألا يكفي المتدبّرَ أن يطالعَ أسبابَ النزولِ للوقوفِ على هذه المعاني؟ والحقيقةُ أنّ معرفةَ أسبابِ النزولِ، على عِظَمِ أهميّتِها ودورِها في بناءِ الفهمِ، تمنحُ إضاءاتٍ جزئيّةً لمواقفَ متفرّقةٍ، ولا تُغني وحدَها عن **النظرةِ الشموليّةِ الجامعةِ** التي تكشفُ مسارَ تكوينِ القرآنِ وبنائِهِ في مجملِهِ. وإذا استقرّ هذا الوعيُ الكلّيُّ في نفسِ القارئِ، أمكنَهُ عندئذٍ أن يُعمِلَ المنهجَ ذاتَهُ داخلَ السورةِ الواحدةِ ليتتبّعَ نبضَ تنزيلِها وتدرّجَ خطابِها.

### لماذا هذا التطبيقُ؟

لئن كانتْ هذه العلومُ والمفاهيمُ من الأمورِ المعلومةِ لدى العلماءِ وطلّابِ علومِ القرآنِ، فإنّها تغيبُ عن وعيِ عمومِ القارئينَ، بل وحتّى عن كثيرٍ ممّن يواظبونَ على تلاوةِ كتابِ اللهِ وربّما يحفظونَهُ عن ظهرِ قلبٍ. ومن هنا جاءتْ فكرةُ هذا التطبيقِ؛ ليكونَ جسراً يقرّبُ هذه المعاني إلى القلوبِ، ويلبّي حاجةَ مؤمنينَ ومؤمناتٍ تتوقُ نفوسُهم إلى منهجٍ يربطُ الآياتِ بسياقِها الحيِّ، كما يفتحُ باباً لاكتشافِ علومٍ جليلةٍ قد تظلُّ خافيةً على كثيرٍ منّا، كأسبابِ النزولِ، والمكّيِّ والمدنيِّ، والناسخِ والمنسوخِ، وفقهِ التدرّجِ.

ولا يخفى على الدارسِ الحصيفِ أنّ كثيراً من السورِ، ولا سيّما الطوالُ منها، قد نزلتْ مفرّقةً على امتدادِ سنواتٍ، ممّا يجعلُ الجزمَ بموضعٍ زمنيٍّ واحدٍ قاطعٍ لكلِّ سورةٍ أو آيةٍ أمراً محلَّ نظرٍ واجتهادٍ؛ ولذلك تعدّدتِ الرواياتُ المأثورةُ عن الصحابةِ وتنوّعتِ اجتهاداتُ المفسّرينَ. فعلى سبيلِ المثالِ، أوردَ الأستاذُ محمّد عزّة دروزةُ في تفسيرِهِ ترجيحاتٍ خاصّةً حولَ بعضِ السورِ، كالرعدِ والحجِّ والإنسانِ والرحمنِ والزلزلةِ، مرجّحاً مكّيّتَها، ولغيرِهِ آراءٌ أخرى في مواضعَ متفرّقةٍ.

ولقد رأيتُ عدمَ الخوضِ في هذه الترجيحاتِ التفصيليّةِ؛ التزاماً بحدودِ التخصّصِ من جهةٍ، ولأنّ التدقيقَ في تلك الجزئيّاتِ على قيمتِهِ العلميّةِ لا يغيّرُ كثيراً في رسمِ الصورةِ العامّةِ، ولا يقدحُ في المقصدِ الجوهريِّ من هذه التجربةِ؛ فالمبتغى هنا هو استيعابُ **المسارِ العامِّ للوحيِ** ونقلُ روحِ البناءِ القرآنيِّ إلى قلبِ القارئِ والدارسِ، لا الجزمُ القطعيُّ بالترتيبِ الدقيقِ لكلِّ آيةٍ وسورةٍ.

### دعوةٌ إلى رحلةٍ متجدّدةٍ.. ولَبِنةٌ في أفقٍ أرحبَ

إنّ هذه دعوةٌ لكلِّ قارئٍ كي يصحبَ القرآنَ في رحلةٍ فكريّةٍ وروحيّةٍ متجدّدةٍ؛ يعيشُ فيها رحلةَ نزولِ الوحيِ، ويربطُ حلقاتِها في ذهنِهِ ووجدانِهِ، لا لمرّةٍ واحدةٍ فحسب، بل في قراءاتٍ متكرّرةٍ تثمرُ بإذنِ اللهِ فهماً أعمقَ، وأفكاراً حيّةً، وعزائمَ صادقةً تبدأُ بإصلاحِ الذاتِ، ثمّ يمتدُّ أثرُها لتُحدثَ حراكاً ونهوضاً واعياً في الفعلِ الجماعيِّ وواقعِ الأمّةِ.

ولا يُرادُ لهذه الرؤيةِ أن تقفَ عند حدودِ الناطقينَ بالعربيّةِ؛ بل تطمحُ إلى تقديمِ هذه التجربةِ خصوصاً وبطريقةٍ آكدَ وأولى لمن يريدونَ قراءةَ القرآنِ بلغةٍ أخرى، لتُتيحَ لهم مدخلاً متماسكاً ومُلهماً لفهمِ رسالتِهِ وتدرّجِها ومنطقِ بنائِها.

وما هذا التطبيقُ إلّا **اللَّبِنةُ الأولى** في مشروعٍ أكبرَ، نرجو اللهَ أن تتكاملَ أركانُهُ مستقبلاً بضمِّ الأحاديثِ النبويّةِ الشريفةِ، وربطِ ذلك كلّهِ بمحطّاتِ السيرةِ النبويّةِ العطرةِ ومراحلِها الزمنيّةِ؛ لتكتملَ اللوحةُ أمامَ القارئِ، ويجتمعَ لهُ الوحيُ المتلوُّ والسنّةُ الشريفةُ والواقعُ النبويُّ في نسقٍ واحدٍ مترابطٍ.

نسألُ اللهَ العليَّ القديرَ أن يباركَ في هذا الجهدِ، وأن يجعلَهُ خالصاً لوجهِهِ الكريمِ، ومفتاحَ خيرٍ وتدبّرٍ وتجديدٍ للرحمةِ في القلوبِ والحكمةِ في العقولِ.

</div>

</details>

<details>
<summary><strong>Introduction (English)</strong></summary>

Praise be to Allah, who revealed the Book to His servant in stages over time, to make firm the heart of the Prophet ﷺ and the hearts of his noble Companions, to build the Islamic character with precision, and to respond to the unfolding events and realities of life. May peace and blessings be upon the one sent as a mercy to the worlds, and upon his family and all of his Companions.

Allah the Almighty says: “And It is a Qur’an which We have separated by intervals that you might recite it to the people over a prolonged period, and We have sent it down progressively.” [Al-Isra’: 106]

And He, Glorified be He, says: “And those who disbelieve say: ‘Why was the Qur’an not revealed to him all at once?’ Thus it is, that We may strengthen thereby your heart; and We have spaced it distinctly.” [Al-Furqan: 32]

The Book of Allah is a shoreless sea and an inexhaustible spring. Within it is “the news of what came before you, the tidings of what will come after you, and the judgment of what is between you. It is decisive, not jest. Whoever abandons it out of arrogance, Allah will break him; whoever seeks guidance elsewhere, Allah will leave him astray. It is the firm rope of Allah, the wise Reminder, and the straight path. Desires cannot distort it, tongues cannot confound it, repeated recitation never wears it out, its wonders never end, and scholars never have their fill of it. Whoever speaks by it speaks the truth; whoever judges by it is just; whoever acts upon it is rewarded; and whoever calls to it is guided to a straight path.”

### Between the “Order of Completion” and the “Order of Construction”

This project is by no means intended as an alternative to the Mushaf order agreed upon by the Ummah, passed down from generation to generation, and recited across the East and the West. There is a fundamental distinction between **reading for recitation and worship**, which follows the Mushaf order, and **reading for contemplation and reflection**, which can explore additional vantage points for understanding and insight.

I recently came across an insightful distinction by the Qur’anic sciences scholar Dr. Mohammad al-Nubani that captures this vision concisely: he distinguishes between **the Order of Completion** — the Mushaf order, for grasping the legislation and guidance in their completed form — and **the Order of Construction** — the order of revelation, for understanding the stages of formation, spiritual refinement, gradual pedagogy, and building.

Accordingly, this effort claims neither a revolutionary breakthrough nor an invented method; rather, it is a humble attempt to revive meanings and foundations that were instinctively present in the consciousness of the first generation — who breathed the atmosphere of Revelation, lived through its descent, and felt its pulse moment by moment — before their radiance dimmed in our modern awareness with the passage of time, the absence of historical context, and the distance between us and the language and eloquence of the Qur’an.

The Companions and their successors, for the most part, surely knew concerning what occasion and for what reason each surah and verse had been revealed. Thus, ʿAbd Allah ibn Masʿud (may Allah be pleased with him) says in Sahih al-Bukhari:

> “By the One besides Whom there is no deity, no verse of the Book of Allah was revealed except that I know concerning whom it was revealed and where it was revealed; and if I knew of anyone more knowledgeable of the Book of Allah than myself whom mounts could reach, I would surely go to him.”

And the Mother of the Believers, ʿA’ishah (may Allah be pleased with her), illuminates the educational and legislative wisdom of this gradual unfolding when a man from Iraq asked her about the arrangement of the Qur’an; she replied, as recorded in Sahih al-Bukhari:

> “What harm is there in whichever part you recite first? The very first part revealed was a surah from the Mufassal mentioning Paradise and the Fire. Then, once people had turned back to Islam, the lawful and unlawful were revealed. Had the first thing revealed been: ‘Do not drink wine,’ they would have said: ‘We will never give up wine!’ And had it been revealed first: ‘Do not commit adultery,’ they would have said: ‘We will never give up adultery!’”

Across the centuries, generations of scholars served the Book of Allah in every dimension: orthography and vocalization, tajweed and canonical recitations, elucidation of rare vocabulary, grammar and rhetorical beauty, documenting the occasions of revelation, distinguishing Meccan from Medinan passages, abrogation, and exegesis. In the realm of understanding and interpretation, Imam al-Shatibi (may Allah have mercy on him) established a golden methodological principle:

> “Medinan surahs should be understood in light of the Meccan ones; likewise, the Meccan surahs in light of one another, and the Medinan surahs in light of one another, according to their order of revelation — otherwise understanding will not be sound. The proof of this is that the meaning of Medinan discourse is largely built upon the Meccan, just as the later passages of each are built upon the earlier ones, as established by induction: whether by clarifying what was concise, specifying what was general, qualifying what was unqualified, detailing what had not yet been detailed, or completing what had not yet appeared in full.”

Applying this principle, a distinguished group of modern scholars and researchers — such as Shaykh ʿAbd al-Rahman Hasan Habannaka al-Maydani, Muhammad ʿIzzat Darwaza, and others — devoted themselves to interpreting the Qur’an in the order of revelation, drawing out lessons and insights and uncovering subtleties that emerge when we keep in view the trajectory of Revelation and the unfolding of Qur’anic discourse.

### Toward a Renewed Engagement with the Qur’an

Someone may ask: why not simply rely on those noble commentaries? In truth, every reader has their own living encounter with the Book of Allah, along with personal insights and meanings that spark in their mind and heart when engaging the text directly. This application is an open invitation to **“unearth” the Qur’an** (*tathwir al-Qur’an*) — to draw forth its treasures and stir its meanings within the soul — a noble expression coined by the great scholar of the Ummah, ʿAbd Allah ibn Masʿud (may Allah be pleased with him), in his authentic saying: “Stir up and delve into the Qur’an, for within it lies the knowledge of the earlier and later generations.”

One might suppose that following the chronological order of revelation is a purely intellectual exercise, or a cold Orientalist rationalism. In truth, nothing could be further from reality: it is a deeply **spiritual and emotional** experience that moves the soul and awakens the heart. Reflect, for example, on the resonance of the Almighty’s words — “This day I have perfected for you your religion” [Al-Ma’idah: 3] — when read among the final passages of Revelation, carrying the note of completion and the quiet whisper of farewell heralding the nearing departure of the noble Messenger ﷺ. And feel how **Surah An-Nasr** resonates as it closes the journey of Revelation right after **Surah At-Tawbah** — also known as the surah of stern warning for its intensity and resolve — so that after such awe, the clouds of severity give way to glad tidings of a great victory, clear triumph, and people entering Allah’s religion in multitudes.

One might also ask: is it not enough for a reflective reader to consult the occasions of revelation (*asbab al-nuzul*) to grasp these meanings? The truth is that while knowing the occasions of revelation is immensely valuable and vital to understanding, it offers localized glimpses into separate moments; by itself it does not replace **the comprehensive, overarching view** that reveals the formation and architecture of the Qur’an as a whole. Once this holistic awareness settles in the reader’s heart, they can then apply the very same lens within a single surah to trace the pulse of its revelation and the progression of its message.

### Why This Application?

While these sciences and concepts are well-known among scholars and students of Qur’anic studies, they are often absent from the awareness of general readers — even many who regularly recite the Book of Allah and perhaps know it by heart. From this came the idea for this application: to serve as a bridge bringing these meanings closer to hearts, to meet the longing of believing men and women whose souls yearn for a method that connects verses to their living context, and to open a door to discovering noble sciences that often remain hidden from many of us — occasions of revelation, Meccan and Medinan phases, abrogation, and the wisdom of gradualism.

It is no secret to the discerning student that many surahs — especially the longer ones — were revealed in portions across several years, making it a matter of scholarly inquiry and interpretation to assign a single definitive chronological point to every surah or verse. Hence the diversity of reports from the Companions and the varying views among exegetes. For instance, Muhammad ʿIzzat Darwaza offered particular preferences in his commentary regarding certain surahs — such as Ar-Raʿd, Al-Hajj, Al-Insan, Ar-Rahman, and Az-Zalzalah — favoring their Meccan classification, while other scholars held different views in various places.

I chose not to delve into these detailed adjudications — both out of respect for the boundaries of scholarly specialization, and because fine-grained debates over such particulars, despite their academic value, scarcely alter the broader picture or detract from the core aim of this experience. The goal here is to grasp **the general trajectory of Revelation** and convey the spirit of the Qur’anic construction to the heart of the reader and student, rather than to make a definitive claim about the exact ordering of every single verse and surah.

### An Invitation to a Renewed Journey… and a First Stone Toward a Wider Horizon

This is an invitation to every reader to accompany the Qur’an on a continually renewed intellectual and spiritual journey: to relive the unfolding of Revelation and connect its chapters in mind and heart — not merely once, but through repeated readings that, by Allah’s leave, yield deeper understanding, living ideas, and sincere resolve that begins with self-renewal and extends outward to inspire conscious renewal in collective action and the life of the Ummah.

Nor is this vision meant to stop at Arabic speakers; rather, it aspires especially and above all to offer this experience to those who wish to read the Qur’an in another language, providing them with a coherent and inspiring gateway to understanding its message, its gradual unfolding, and the logic of its structure.

This application is only **the first stone** in a larger project whose pillars we pray Allah will bring to completion in the future by incorporating the noble Prophetic hadiths and linking them with the milestones and chronology of the fragrant Prophetic Sirah — so that the full panorama unfolds before the reader, uniting the recited Revelation, the noble Sunnah, and the Prophetic reality in one harmonious, interconnected whole.

We ask Allah, the Most High, the Almighty, to bless this effort, to make it sincerely devoted to His Noble Countenance, and to make it a key to goodness, contemplation, and a renewal of mercy in hearts and wisdom in minds.

</details>

<a id="demarrage"></a>
## Démarrage

Depuis la racine du dépôt ou de votre fork, utilisez Python 3 et Node.js avec npm. Les versions de référence pour les contrôles automatisés sont Python 3.12 et Node.js 24.

```sh
npm ci
python3 build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Ouvrez [le lecteur local](http://127.0.0.1:8000/) ou [le sommaire](http://127.0.0.1:8000/sommaire.html). Modifiez les sources, relancez la génération puis rechargez le site. Si une ancienne version persiste, vérifiez le cache du service worker.

**English quick start.** Fork or clone the repository, install Python and Node.js, then run the three commands above. The default build produces the static reader without Hadith collections. No account or API key is required. Contributions in English, French and Arabic are welcome.

## Où intervenir

| Dossier | Contenu |
| --- | --- |
| [builder/](builder/) | Assemblage des ressources, pages HTML et données de navigation |
| [src/reader/](src/reader/) | Lecture dynamique, recherche, menus et préférences |
| [src/styles/](src/styles/) | Styles, thèmes et impression |
| [src/locales/](src/locales/) | Libellés de l’interface |
| [source/](source/) | Textes, métadonnées, traductions, annotations et polices |
| [tests/](tests/) | Contrôles Python, tests JavaScript et scénarios Playwright |

Le [guide de contribution](CONTRIBUTING.md) décrit les contrôles à exécuter. Les demandes de fusion vers `main` sont vérifiées par [GitHub Actions](.github/workflows/ci.yml). Une correction de texte doit documenter sa référence, sa version et le verset concerné.

## Génération et hébergement

`npm ci` installe notamment esbuild. `python3 build.py`, `npm run build` et `make build` produisent la même édition dans `dist/`. Le générateur remplace ce répertoire lors de chaque génération. Pour obtenir une sortie séparée, utilisez `python3 build.py --out chemin-vers-un-dossier-dedie`.

La version publique est en ligne sur **[issamchawni.github.io/quran-chrono](https://issamchawni.github.io/quran-chrono/)**. Elle est régénérée et publiée par GitHub Pages à chaque push sur `main`, une fois `make check` réussi.

Un hébergeur statique peut servir le contenu de `dist/` en HTTPS. Conservez l’arborescence et les notices de licence. Seuls les fichiers générés sont nécessaires sur le serveur. Le dépôt contient les sources pour permettre aux contributeurs de reconstruire le site.

## Synchronisation de Warsh

Le texte et les correspondances proviennent de [Quranpedia.net](https://quranpedia.net), [mushaf n° 4](https://api.quranpedia.net/dumps/mushafs-4.json.gz), version 2026-12-12. Voir les [conditions de réutilisation](source/warsh/Quranpedia-LICENSE.md) et [corrections](https://quranpedia.net/api/v1/changes?since=2026-12-12). Le fichier TTF du [Complexe du roi Fahd](https://qurancomplex.gov.sa/fonts/warsh) est fourni dans sa version originale avec sa [licence](source/warsh/FONT-LICENSE.txt).

Les deux lectures partagent les mêmes 480 huitièmes et 604 pages du lecteur Hafs. Les ancres historiques restent valables. Lorsqu’un même emplacement contient le début d’un deuxième verset Warsh, le suffixe `-wN` permet de viser ce verset. La numérotation Warsh apparaît uniquement en fin de verset. Les traductions sont repérées selon Hafs. Les annotations de tajwid Hafs restent réservées à Hafs.

La table `source/warsh/synchronisation-hafs-warsh.json` utilise les numéros canoniques et les indices UTF-16 du texte source, début inclus et fin exclue. Les cinq versets Warsh qui franchissent une limite de page ou de huitième sont 4:44, 7:28, 20:86, 24:36 et 24:42. Une relecture qualifiée des 80 repères internes reste à effectuer avant diffusion. Le contrôle automatique vérifie la reconstruction intégrale du texte et la stabilité des emplacements. Lors d’une mise à jour, revoir la concordance et valider les empreintes dans `warsh_data.py` avant de reconstruire le site.

## Tajwid Warsh · bêta

Dans **Réglages → Lecture du Coran**, choisir **Warsh ʿan Nafiʿ** puis activer **Tajwid Warsh · bêta**. Ce réglage est désactivé par défaut. Le lecteur mémorise séparément le choix pour Hafs et pour Warsh. Le bouton apparaît lorsque le texte arabe est visible. La lecture facilitée et sa ponctuation éditoriale sont projetées sur Warsh à partir de l’édition standard Hafs (`warsh_editorial_insertions` / `data-warsh-ins`). Les renvois vers les hadiths conservent leur référence Hafs, indiquée dans la Hâshiya.

Les couleurs constituent une aide partielle et automatique. Une relecture par un spécialiste de Warsh reste nécessaire avant diffusion. Le calcul suppose un arrêt à la fin de chaque verset Warsh. Il ne couvre ni les liaisons entre versets, ni les basmalas d’ouverture non numérotées. Il ne précise pas la durée des allongements. Le guide ajoute une septième couleur pour le naql, le taqlīl, le tashīl et l’ibdāl.

[Quranic Phonemizer 3.0.5](https://pypi.org/project/quranic-phonemizer/3.0.5/) ([licence MIT](source/warsh/QUD-LICENSE.txt)) analyse les 6 214 versets dans leur numérotation Warsh. Le générateur compare la séquence complète de lettres de chaque verset après normalisation des différences d’encodage. Il reporte les positions sur le texte original, sans le modifier. Il retient les règles pour lesquelles il peut identifier une lettre support et donne priorité à une seule couleur en cas de superposition. Les compteurs de plages affichées et de règles filtrées sont conservés dans le fichier de données.

Le site utilise directement `source/warsh/tajweed.json`, y compris hors connexion. Pour régénérer uniquement ce fichier, dans un environnement Python 3.12 isolé, exécuter les commandes suivantes.

```bash
python -m pip install quranic-phonemizer==3.0.5 PyYAML==6.0.5
python prepare_warsh_tajweed.py
```

Si le résultat change, contrôler les différences avant de mettre à jour `TAJWEED_SHA256` dans `warsh_data.py`. La génération du site vérifie les empreintes des données, les bornes des plages et leur découpage aux repères Hafs. Les tests comparent les couleurs de chaque fragment au verset Warsh complet dans les deux ordres de lecture.

## Rendu du Tajwid

Sur ordinateur, les couleurs s’appuient sur CSS Custom Highlight pour préserver les liaisons entre les lettres arabes. Sur écran tactile ou sans cette fonction, le lecteur colore des segments de lettres liées. Le Tajwid Warsh reste disponible dans les réglages en tant que fonctionnalité bêta.

La traduction anglaise masque les repères de versets dans le texte affiché. Les références restent disponibles pour la navigation et la sélection.

En mode traduction seule, le lecteur présente une version unique, sans sélecteur Hafs/Warsh ni repères ou notes de référence dans le texte. Le choix de lecture arabe est conservé et rétabli au retour au texte arabe. Les notes restent accessibles en mode bilingue.

## Polices de lecture

Le choix de la lecture détermine la police. Hafs utilise **Scheherazade New**, en lecture classique et en lecture facilitée. Warsh utilise **KFGQPC Warsh V3**. Le lecteur conserve la taille du texte en passant de l’une à l’autre. Les anciens choix de police sont ignorés.

Les deux familles et leurs [licences](source/fonts/README.txt) sont incluses dans le site et mises en cache à l’installation. Le navigateur charge les polices depuis le site, y compris pour la recherche et l’impression.

## Licence

Le [code original est sous licence MIT](LICENSE). Consultez les [sources et conditions de réutilisation](THIRD_PARTY.md) des textes, données, traductions, polices et annotations avant de redistribuer un fork.

## Mise à jour du lecteur

Sur le même site et dans le même navigateur, Quran Chrono reprend au premier chargement les préférences et la progression antérieures. Les valeurs déjà enregistrées sous le nouveau nom restent prioritaires. Une autre origine web ou une autre identité d’application dispose de son propre stockage.

## Documentation

- [Spécifications produit](docs/PRODUCT.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Backlog et priorités](docs/BACKLOG.md)
