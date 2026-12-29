"use strict";
/* ============================================================
   STATIC CACHE — derived from Mike's two published iCloud
   calendars (Autumn 2026 + Home) on 2026-09-12. Refreshed by
   Claude, not by the page. Nothing here is invented.
   ============================================================ */
const TZ = "America/New_York";
// 52-Week Black Biography Journey — from Mike's own guide ("The Lives That Shaped History"). [week, name, role, years, explore, profile]
const BIO_PEOPLE = [[1, "Malcolm X", "American Muslim Minister & Human Rights Activist", "1925–1965", "Identity, personal transformation, conviction, evolving beliefs", "Born Malcolm Little in Omaha in 1925, he grew up amid racial violence: his family’s home was burned, his father died under disputed circumstances, and his mother was later institutionalized. By twenty he was in a Massachusetts prison, where he read voraciously, rebuilt his vocabulary by copying a dictionary, and joined the Nation of Islam. As its most electrifying minister he became America’s sharpest critic of racism, until a bitter break with Elijah Muhammad and a 1964 pilgrimage to Mecca reshaped his views on race and faith. He was assassinated in 1965 while still rethinking what he believed, which makes his life a rare record of a person changing his mind in public."], [2, "Frederick Douglass", "American Abolitionist, Orator & Writer", "c. 1818–1895", "Self-education, determination, pursuit of freedom", "Born into slavery on Maryland’s Eastern Shore, Frederick Bailey learned to read against the law, partly by trading bread for lessons from white boys on the streets of Baltimore. In 1838 he escaped north, took the name Douglass, and within a few years was one of the most commanding speakers in the abolitionist movement. His 1845 Narrative made him famous and endangered his freedom, sending him to Britain until supporters purchased it outright. Later he broke with William Lloyd Garrison over the Constitution, pressed Lincoln on emancipation, and backed women’s suffrage. His life asks what literacy makes possible, and who has the right to tell a person’s story."], [3, "Maya Angelou", "American Poet, Memoirist & Civil Rights Activist", "1928–2014", "Self-worth, adversity, finding your voice", "Born Marguerite Johnson and raised largely by her grandmother in segregated Stamps, Arkansas, Maya Angelou was sexually assaulted at eight and then barely spoke for about five years. That silence became a period of intense reading and listening that later shaped her command of language. Before she was a writer she was a streetcar conductor, cook, dancer and nightclub singer, then a journalist in Egypt and Ghana and an organizer for Martin Luther King Jr.’s SCLC. Her 1969 memoir I Know Why the Caged Bird Sings opened a seven-volume autobiography that treated a Black woman’s ordinary life as literature. Studying her raises the question of how a voice, once lost, is rebuilt."], [4, "Trevor Noah", "South African Comedian, Writer & Television Host", "Born 1984", "Adaptability, cultural identity, different environments", "Trevor Noah was born in Johannesburg in 1984 to a Black Xhosa mother and a white Swiss father, at a time when their relationship was a crime under apartheid law. His memoir Born a Crime describes a childhood spent between categories, using languages and humor to move among groups the system had kept apart. At its center is his mother, fiercely independent and devout, whose life was nearly ended by domestic violence. After building a stand-up career at home, he succeeded Jon Stewart as host of The Daily Show in 2015 and led it for seven years. His story is a study in adaptability, and in belonging to several worlds without being fully claimed by any one of them."], [5, "James Baldwin", "American Novelist, Essayist & Social Critic", "1924–1987", "Critical thinking, identity, relationships", "The eldest of nine children in Harlem, raised under a harsh preacher stepfather, James Baldwin was himself a boy preacher before he walked away from the pulpit toward literature. In 1948, worn down by American racism, he left for Paris, where distance let him write Go Tell It on the Mountain and the essays of Notes of a Native Son. He returned during the civil rights movement and became one of its most penetrating witnesses, most famously in The Fire Next Time. His novel Giovanni’s Room portrayed love between men at a time when that cost him standing even among allies. Reading him means being asked, again and again, to be honest about yourself."], [6, "Booker T. Washington", "American Educator & Founder of Tuskegee Institute", "1856–1915", "Education, institution-building, economic independence", "Born into slavery in Virginia, Booker T. Washington worked in salt furnaces and coal mines as a boy before traveling, largely on foot, to Hampton Institute to get an education. In 1881, at twenty-five, he was chosen to lead the new Tuskegee Institute in Alabama, which he built from borrowed buildings into a major institution through student labor and relentless fundraising. His 1895 Atlanta address urged Black Southerners to prioritize vocational skill and economic progress over immediate political equality, and made him the most powerful Black American of his era. W. E. B. Du Bois attacked that bargain, yet historians later found Washington had secretly funded legal challenges to segregation. He is a case study in strategy under constraint."], [7, "W. E. B. Du Bois", "American Sociologist, Historian & Civil Rights Leader", "1868–1963", "Intellectual curiosity, education, social responsibility", "Raised in Great Barrington, Massachusetts, W. E. B. Du Bois studied at Fisk and in Berlin and in 1895 became the first Black American to earn a Harvard PhD. His study The Philadelphia Negro and his 1903 classic The Souls of Black Folk, with its idea of “double consciousness,” helped define how race in America would be analyzed. He co-founded the NAACP in 1909 and edited its magazine, The Crisis, for nearly a quarter century, sharply opposing Booker T. Washington’s gradualism. Over time he lost faith in American reform, turned to socialism and Pan-Africanism, and died in Ghana on the eve of the 1963 March on Washington. Few lives show an intellect evolving across so many decades."], [8, "Bryan Stevenson", "American Lawyer & Founder of the Equal Justice Initiative", "Born 1959", "Empathy, justice, purpose, moral courage", "Bryan Stevenson grew up in a poor, racially segregated community in southern Delaware and reached Harvard Law School unsure of his direction, until an internship with lawyers defending death-row prisoners in Georgia redirected his life. In 1989 he founded the Equal Justice Initiative in Montgomery, Alabama, which has won relief for well over a hundred condemned prisoners and argued against life sentences for children before the U.S. Supreme Court. His memoir Just Mercy centers on Walter McMillian, sentenced to death for a murder he did not commit. In 2018 EJI opened the National Memorial for Peace and Justice, confronting the history of lynching. His work presses a hard question: is a person more than the worst thing they have done?"], [9, "Chimamanda Ngozi Adichie", "Nigerian Novelist & Essayist", "Born 1977", "Cultural identity, storytelling, multiple perspectives", "Chimamanda Ngozi Adichie grew up on the university campus at Nsukka, Nigeria, in a house once occupied by the novelist Chinua Achebe, and studied medicine briefly before leaving for the United States to write. Her novels moved from family and faith in Purple Hibiscus, to the Biafran war that took both her grandfathers in Half of a Yellow Sun, to migration and race in Americanah. Her 2009 talk “The Danger of a Single Story” became one of the most watched TED talks, arguing that one narrative about a people produces stereotypes. Her essay We Should All Be Feminists reached an even wider audience, while some later remarks on gender drew public criticism. Her work asks who gets to tell the story, and from where."], [10, "John Lewis", "American Civil Rights Leader & U.S. Congressman", "1940–2020", "Courage, perseverance, principles", "The son of Alabama sharecroppers, John Lewis practiced sermons on the family’s chickens and was drawn into the movement by the Montgomery bus boycott and the voice of Martin Luther King Jr. As a student in Nashville he trained in nonviolent resistance, sat in at lunch counters, rode with the 1961 Freedom Riders, and at twenty-three spoke at the March on Washington as chairman of SNCC. On March 7, 1965, state troopers fractured his skull on the Edmund Pettus Bridge in Selma, a day that helped push the Voting Rights Act into law. He went on to represent Atlanta in Congress from 1987 until his death. His life is a long lesson in the discipline nonviolence actually demands."], [11, "Reginald F. Lewis", "American Lawyer, Financier & Business Executive", "1942–1993", "Acquisitions, ambition, building businesses", "Raised in a working-class East Baltimore neighborhood, Reginald F. Lewis won a place at Harvard Law School after impressing faculty in a summer program, before he had formally applied. He became a corporate lawyer, then in 1983 founded TLC Group and bought the McCall Pattern Company, selling it a few years later for many times his investment. In 1987 he led the $985 million leveraged buyout of Beatrice International Foods, creating the first Black-owned American company with more than $1 billion in annual sales. He died of brain cancer at fifty, at the height of his career. His story is a close study of deal-making, negotiation, and how ownership compounds."], [12, "Robert F. Smith", "American Investor & Founder of Vista Equity Partners", "Born 1962", "Private equity, technology investing, philanthropy", "As a Denver high school student, Robert F. Smith called Bell Labs until it gave him an internship meant for college students; he went on to study chemical engineering at Cornell. After working as an engineer and earning a Columbia MBA, he moved into technology deals at Goldman Sachs. In 2000 he founded Vista Equity Partners, which became one of the largest firms investing only in enterprise software. He drew national attention in 2019 by pledging to pay off the student debt of Morehouse College’s graduating class, and in 2020 admitted to a long-running tax-evasion scheme in a non-prosecution agreement, paying $139 million. His life raises sharp questions about specialization, wealth, and accountability."], [13, "Aliko Dangote", "Nigerian Industrialist & Founder of the Dangote Group", "Born 1957", "Industrial development, long-term investing", "Born into a prosperous trading family in Kano, Aliko Dangote began in 1977 by trading commodities such as cement, sugar and rice with a loan from his uncle. He later made a decisive shift from importing goods to manufacturing them, building Dangote Cement into Africa’s largest cement producer with plants across the continent. His most ambitious bet, a vast oil refinery near Lagos that began production in 2024, aims to end Nigeria’s paradox of exporting crude while importing fuel. Critics point to the closeness between his businesses and government policy, including import protections that favored his industries. His career is a lens on patient industrial investment, scale, and how private enterprise and the state shape each other."], [14, "Madam C. J. Walker", "American Entrepreneur & Philanthropist", "1867–1919", "Entrepreneurship, innovation, independence", "Born Sarah Breedlove on a Louisiana plantation, the first in her family born free, she was orphaned at seven, married at fourteen, widowed by twenty, and spent years as a washerwoman. Struggling with hair loss, she experimented with treatments and in 1906 launched her own line of hair-care products for Black women under the name Madam C. J. Walker. She built the business through door-to-door demonstrations, mail order, beauty schools, and a network of thousands of sales agents, many of them women earning independent incomes for the first time. She became one of the most successful self-made women in America and funded the NAACP and anti-lynching campaigns. Her story shows a product business that was also a system for creating economic independence."], [15, "Strive Masiyiwa", "Zimbabwean Telecommunications Entrepreneur & Founder of", "Econet Born 1961", "Persistence, telecommunications, African business", "Born in Southern Rhodesia and trained in Britain as an electrical engineer, Strive Masiyiwa returned to newly independent Zimbabwe to start an engineering firm. When he sought a license for a mobile network, the government resisted, and a legal battle of roughly five years ended with the courts striking down the state monopoly; Econet Wireless went live in 1998. Under political pressure he later left Zimbabwe and expanded Econet across Africa into mobile, fintech and fiber broadband. His philanthropy has funded scholarships for tens of thousands of students. His story asks how much an entrepreneur should be willing to risk against the state."], [16, "Mellody Hobson", "American Investment Executive & Co-CEO of Ariel Investments", "Born 1969", "Investing, financial literacy, leadership", "The youngest of six children raised by a single mother in Chicago, Mellody Hobson lived through evictions and shut-off utilities, experiences that sharpened her interest in financial security. After Princeton she joined Ariel Investments, the patient, value-oriented firm founded by John W. Rogers Jr., and rose to become its president and later co-CEO. She chaired the Starbucks board from 2021 to 2024, served on the board of JPMorgan Chase, and has argued publicly for being “color brave” rather than color blind. Through it all she has treated financial literacy as unfinished civic business. Her life shows how early scarcity can become a lifelong professional purpose."], [17, "John H. Johnson", "American Publisher & Founder of Johnson Publishing Company", "1918–2005", "Media entrepreneurship, underserved markets", "Born in Arkansas City, Arkansas, John H. Johnson moved to Chicago with his mother during the Great Migration, partly because their town had no high school for Black students. In 1942 he used his mother’s furniture as collateral for a $500 loan to launch Negro Digest. Ebony followed in 1945 and Jet in 1951, magazines that portrayed Black achievement, style and family life at a time when mainstream media ignored or caricatured it. He spent years persuading national advertisers that Black consumers were a market worth serving, and later added Fashion Fair Cosmetics. His career shows how an overlooked audience can become both a business and a culture."], [18, "Sheila Johnson", "American Entrepreneur & Co-Founder of BET", "Born 1949", "Ownership, entrepreneurship, reinvention", "Trained as a classical violinist, Sheila Johnson co-founded Black Entertainment Television with her then-husband Robert L. Johnson in 1980. When Viacom bought the network in 2001, she became one of the first Black American women to reach billionaire status. After a painful divorce, she reinvented herself in her fifties and sixties, founding Salamander Hotels & Resorts, taking ownership stakes in professional sports teams, and building a second career in philanthropy and film. Her memoir Walk Through Fire describes rebuilding her confidence after years in a difficult marriage. Her life is a study of ownership, and of finding your own voice after others have defined you."], [19, "David Steward", "American Businessman & Co-Founder of World Wide Technology", "Born 1951", "Technology entrepreneurship, business relationships", "Growing up in segregated Clinton, Missouri, David Steward was kept out of places like the town swimming pool, and later worked in sales for Union Pacific and Federal Express. In 1990 he co-founded World Wide Technology in St. Louis, a company that started small and grew into one of the largest Black-owned businesses in the United States, with revenues in the tens of billions of dollars. WWT built its position through long-term partnerships with major technology manufacturers and as a systems integrator for corporations and government agencies. Steward credits his Christian faith with shaping how he leads. His story is about trust as a business asset, built slowly and over decades."], [20, "Patrice Motsepe", "South African Mining Entrepreneur & Investor", "Born 1962", "Mining, investing, economic development", "Raised in a family of shopkeepers north of Pretoria, Patrice Motsepe trained as a lawyer and became the first Black partner at the Johannesburg firm Bowman Gilfillan. In the mid-1990s, as apartheid ended, he bought marginal gold-mine shafts that large companies considered unprofitable and made them viable by cutting costs. He built African Rainbow Minerals into a major diversified mining group and became South Africa’s first Black billionaire. He also became a leading figure in sport, owning Mamelodi Sundowns and serving as president of the Confederation of African Football since 2021. His career raises questions about economic transformation and who benefits from a nation’s natural resources."], [21, "Patrice Lumumba", "First Prime Minister of the Congo", "1925–1961", "Congolese independence, sovereignty, leadership", "Educated in mission schools and working as a postal clerk and beer salesman in the Belgian Congo, Patrice Lumumba founded the Congolese National Movement, one of the few parties seeking a unified nation rather than an ethnic one. At the independence ceremony on June 30, 1960, he condemned colonial abuses in a speech delivered in front of Belgium’s King Baudouin. Within weeks the army mutinied, mineral-rich Katanga seceded, and his appeal to the Soviet Union for help alarmed Western governments. Dismissed and arrested, he was executed in January 1961 by Katangan forces with Belgian involvement, while the CIA had also plotted his death. His brief rule is a study of sovereignty under Cold War pressure."], [22, "Thomas Sankara", "President of Burkina Faso", "1949–1987", "Political reform, self-reliance, public service", "An army captain and Marxist revolutionary, Thomas Sankara took power in Upper Volta in a 1983 coup at thirty-three and renamed it Burkina Faso, “land of upright people.” His government ran mass vaccination and literacy campaigns, planted millions of trees, banned female genital mutilation and forced marriage, and placed women in senior posts. He lived austerely, selling off the government’s Mercedes fleet in favor of modest Renault 5s. His rule was also authoritarian, curbing unions and the press and trying opponents in revolutionary tribunals. In 1987 he was killed in a coup that brought his close comrade Blaise Compaoré to power, later convicted in absentia for the murder. He forces a question: what happens when idealism and democracy diverge?"], [23, "Nelson Mandela", "South African Anti-Apartheid Leader & President", "1918–2013", "Perseverance, reconciliation, leadership", "Born into the Thembu royal family in the Eastern Cape, Nelson Mandela trained as a lawyer and opened South Africa’s first Black-run law firm with Oliver Tambo. After the 1960 Sharpeville massacre he helped found the ANC’s armed wing, Umkhonto we Sizwe, a choice that led to a life sentence at the Rivonia Trial in 1964. He spent twenty-seven years in prison, eighteen of them on Robben Island, becoming the world’s best-known political prisoner. Released in 1990, he negotiated the end of minority rule and in 1994 became South Africa’s first democratically elected president, making reconciliation the center of his presidency. His life invites study of when leaders choose force, when they choose forgiveness, and what each can achieve."], [24, "Kwame Nkrumah", "First Prime Minister & President of Ghana", "1909–1972", "Pan-Africanism, independence, nation-building", "Kwame Nkrumah spent a decade studying at Lincoln University and the University of Pennsylvania, then in London, absorbing Pan-Africanist ideas before returning to the Gold Coast in 1947 to lead the independence movement. His campaign of “Positive Action” strikes and boycotts landed him in prison, and then, after an election victory, in government. In 1957 Ghana became the first sub-Saharan African colony to win independence, and he became the continent’s most prominent advocate of African unity. Yet he also declared a one-party state, jailed opponents without trial, and was overthrown in a 1966 coup while abroad. His story tests how liberation leaders handle the power they win."], [25, "Julius Nyerere", "First President of Tanzania", "1922–1999", "Education, national unity, political philosophy", "A schoolteacher before he was a politician, Julius Nyerere was known throughout his life as Mwalimu, Swahili for “teacher,” and led Tanganyika to independence in 1961 without armed struggle. He joined Tanganyika and Zanzibar into Tanzania and promoted Swahili as a national language, knitting together well over a hundred ethnic groups. His philosophy of ujamaa, a village-based African socialism, expanded literacy and health care, but forced resettlement disrupted farming and the economy faltered. Unusually, he stepped down voluntarily in 1985 and later acknowledged failures in his own economic policies. His life is a rare example of a founding leader who admitted his mistakes and gave up power."], [26, "Wangari Maathai", "Kenyan Environmentalist & Nobel Peace Laureate", "1940–2011", "Environmental leadership, community organizing", "Raised in rural central Kenya, Wangari Maathai studied in the United States through the “Kennedy Airlift” scholarships and became the first woman in East and Central Africa to earn a doctorate. In 1977 she founded the Green Belt Movement, paying rural women to plant trees against deforestation, eroding soil, and failing water sources; tens of millions were planted. Her environmental work turned political as she fought land grabs and the authoritarian rule of Daniel arap Moi, and she was beaten and jailed for it. In 2004 she became the first African woman awarded the Nobel Peace Prize. Her life shows how planting a tree can become an argument about democracy."], [27, "Steve Biko", "South African Anti-Apartheid Activist", "1946–1977", "Black consciousness, identity, resistance", "As a medical student in Durban, Steve Biko broke away from the whiteled multiracial student union and co-founded the South African Students’ Organisation, insisting that Black South Africans must lead their own liberation. He became the leading voice of the Black Consciousness Movement, which held that freeing people from internalized inferiority was the first step toward political freedom. The government banned him in 1973, restricting where he could go and forbidding him to speak publicly. In 1977 he was detained, beaten in police custody, and died at thirty, provoking international outrage. His ideas raise lasting questions about psychological liberation and the right to define oneself."], [28, "Ellen Johnson Sirleaf", "President of Liberia & Nobel Peace Laureate", "Born 1938", "Rebuilding institutions, public accountability", "A Harvard-trained economist, Ellen Johnson Sirleaf served as Liberia’s finance minister and was imprisoned under military rule in the 1980s before building a career at the World Bank and the United Nations. She initially supported Charles Taylor’s rebellion, a decision she later called a mistake, and Liberia’s truth commission recommended she be barred from office. In 2005, after years of civil war, she was elected president, becoming Africa’s first elected female head of state. She cut the national debt, rebuilt institutions, and led the country through the 2014 Ebola epidemic, while facing criticism over corruption and appointments of relatives. Her life is a study in rebuilding a state, and in being held to account."], [29, "Amílcar Cabral", "Bissau-Guinean & Cape Verdean Liberation Leader", "1924–1973", "Political strategy, culture, liberation", "Born in Portuguese Guinea to Cape Verdean parents, Amílcar Cabral trained as an agronomist in Lisbon, and his agricultural surveys gave him an intimate knowledge of rural society. In 1956 he co-founded the PAIGC, which waged an armed struggle against Portuguese rule in Guinea-Bissau and Cape Verde. He was as much a theorist as a commander, arguing that culture was central to liberation and building schools, clinics and local governance in the zones his movement controlled. He was assassinated in Conakry in January 1973, months before Guinea-Bissau declared independence. His writings ask how a movement turns ideas into the daily work of governing."], [30, "Funmilayo Ransome-Kuti", "Nigerian Educator & Women’s Rights Activist", "1900–1978", "Community organizing, women’s rights", "Among the first girls to attend Abeokuta Grammar School, Funmilayo Ransome-Kuti became a teacher and organizer who turned a ladies’ club into the Abeokuta Women’s Union. In the late 1940s she led thousands of market women in protests against unfair taxes imposed by the colonialbacked ruler of Abeokuta, forcing his temporary abdication. She campaigned for women’s voting rights and Nigerian independence, and her travels to Communist countries drew official suspicion. She was the mother of the musician Fela Kuti, and in 1977 soldiers raiding his compound threw her from a window; she died of her injuries the next year. Her life shows how organizing ordinary women became national political power."], [31, "George Washington Carver", "American Agricultural Scientist & Educator", "c. 1864–1943", "Curiosity, experimentation, service", "Born into slavery in Missouri near the end of the Civil War, George Washington Carver was kidnapped as an infant with his mother and raised afterward by the couple who had enslaved them. Turned away by one college because he was Black, he became the first Black student at Iowa State, where he earned a master’s degree in agricultural science. Recruited to Tuskegee by Booker T. Washington, he taught crop rotation and promoted peanuts, sweet potatoes and soybeans to restore soils exhausted by cotton. He devised hundreds of uses for these crops, though popular legend inflates his record, including the myth that he invented peanut butter. His story is about science aimed squarely at the needs of poor farmers."], [32, "Katherine Johnson", "American NASA Mathematician", "1918–2020", "Mathematics, perseverance, problem-solving", "A prodigy from White Sulphur Springs, West Virginia, Katherine Johnson finished high school at fourteen and college at eighteen, and in 1939 was among the first Black students to integrate West Virginia University’s graduate school. In 1953 she joined the segregated West Area Computing unit at Langley, part of NASA’s predecessor. She calculated the trajectory for Alan Shepard’s 1961 flight, and before John Glenn’s 1962 orbital mission he asked that she personally check the electronic computer’s numbers. Her work later fed into Apollo 11, and the book and film Hidden Figures brought her story to a wide audience. Her life shows what precision looks like when your work must be beyond question."], [33, "Charles Drew", "American Surgeon & Blood-Banking Pioneer", "1904–1950", "Medical innovation, research, leadership", "A star athlete at Amherst, Charles Drew studied medicine at McGill and then researched blood preservation at Columbia, where in 1940 he became the first Black American to earn a doctor of medical science degree there. That year he directed the Blood for Britain project, applying his methods to process plasma at scale, and then led the American Red Cross’s pilot blood bank. He openly criticized the military’s policy of separating blood by race as scientifically baseless, and left the program soon after. At Howard University he trained a generation of Black surgeons before dying at forty-five after a car crash; the story that he was refused care because of race has been debunked. His career joins scientific rigor with principled dissent."], [34, "Ernest Everett Just", "American Biologist", "1883–1941", "Scientific inquiry, persistence", "Born in Charleston, South Carolina, Ernest Everett Just graduated magna cum laude from Dartmouth and became a leading researcher on fertilization and the cell surface, spending summers at the Marine Biological Laboratory in Woods Hole. In 1915 he received the NAACP’s first Spingarn Medal, while building the biology program at Howard University. Despite an international reputation, he was never offered a post at a major American research university. In the 1930s he worked mostly in Europe, where he found more respect, and published The Biology of the Cell Surface in 1939. His story is about the scientific work that racism made harder, and the questions it pursued anyway."], [35, "Gladys West", "American Mathematician", "1930–2026", "Mathematics, geospatial technology", "Gladys West grew up on a small farm in rural Dinwiddie County, Virginia, where she saw education as the way out of field work, and won a scholarship to Virginia State College. In 1956 she joined the Naval Proving Ground at Dahlgren as one of only a handful of Black employees. Over a career of four decades she programmed computers to build ever more precise models of the Earth’s shape, work that became foundational to the Global Positioning System. Her contribution received wide recognition only in 2018, long after retirement, around the time she earned a PhD in her seventies. She died in January 2026 at ninety-five, famously still preferring paper maps."], [36, "Philip Emeagwali", "Nigerian-American Computer Scientist", "Born 1954", "Parallel computing, computational research", "Forced out of school when the Nigerian Civil War engulfed his region, Philip Emeagwali continued studying largely on his own before earning a scholarship to the United States. In 1989 he received the Gordon Bell Prize for using the massively parallel Connection Machine to simulate oilreservoir flow, an early demonstration of what thousands of small processors could do together. He became a celebrated figure in Nigeria and the diaspora. Some of the larger claims made about him, including that he is a “father of the internet,” are disputed by computing historians. His story is useful both for its science and for how public narratives about achievement can outgrow the record."], [37, "Percy Julian", "American Research Chemist", "1899–1975", "Chemistry, innovation, professional barriers", "The grandson of enslaved people, Percy Julian left Montgomery, Alabama, where Black students could not attend public high school, graduated first in his class at DePauw, and earned a chemistry PhD at the University of Vienna. In 1935 he achieved the first total synthesis of physostigmine, a glaucoma drug. Denied a university professorship, he became director of research at the Glidden Company, where he developed ways to make hormones such as progesterone and testosterone from soybeans. When he moved his family to the white Chicago suburb of Oak Park, their house was firebombed. He later founded Julian Laboratories and held more than a hundred patents, a career that shows how talent routes around closed doors."], [38, "Mae Jemison", "American Physician, Engineer & Astronaut", "Born 1956", "Interdisciplinary learning, exploration", "Raised in Chicago, Mae Jemison entered Stanford at sixteen, graduating in chemical engineering and African and African-American studies, then earned a medical degree at Cornell. She served as a Peace Corps medical officer in Sierra Leone and Liberia before NASA selected her in 1987. In 1992 she flew aboard Space Shuttle Endeavour, becoming the first African American woman in space. She left NASA the following year to found a technology company and later led the 100 Year Starship initiative on interstellar travel. A trained dancer as well as a scientist, she argues that art and science spring from the same creativity, a view her life demonstrates."], [39, "Muhammad Ali", "American Boxer & Activist", "1942–2016", "Confidence, sacrifice, convictions, competition", "Cassius Clay of Louisville took up boxing at twelve after his bicycle was stolen and won Olympic gold in Rome in 1960. In 1964 he upset Sonny Liston for the heavyweight title, announced he had joined the Nation of Islam, and soon took the name Muhammad Ali. When he refused induction into the Army in 1967 on religious grounds, he was stripped of his title and lost more than three years of his prime, until the Supreme Court overturned his conviction in 1971. He regained the title from George Foreman in 1974 and fought three brutal bouts with Joe Frazier. Later living with Parkinson’s disease, he became a global symbol of conviction, though his early views and public cruelty toward Frazier complicate the legend."], [40, "Serena Williams", "American Tennis Champion", "Born 1981", "Discipline, resilience, pressure", "Coached by her father on public courts in Compton, California, Serena Williams and her sister Venus followed a plan he had drawn up before they were born. She won twenty-three Grand Slam singles titles, the most of any player in the Open Era, and held the world No. 1 ranking for 319 weeks. She won the 2017 Australian Open while pregnant, then survived life-threatening complications after giving birth. Throughout her career she faced racist and sexist scrutiny, and episodes such as her 2018 U.S. Open dispute with an umpire divided opinion. Since retiring in 2022 she has focused on venture investing. Her career shows what sustained excellence costs under constant public pressure."], [41, "Kobe Bryant", "American Basketball Player", "1978–2020", "Practice, competitive mentality, development", "The son of an NBA player, Kobe Bryant spent much of his childhood in Italy before returning to suburban Philadelphia and going straight from high school to the NBA in 1996. Over twenty seasons with the Los Angeles Lakers he won five championships and became known for an obsessive work ethic he called the “Mamba Mentality.” In 2003 he was charged with sexual assault in Colorado; the criminal case was dropped and a civil suit was settled, and it remains part of his record. After retiring he won an Academy Award for the animated short Dear Basketball. He died in a 2020 helicopter crash along with his daughter Gianna and seven others. His life invites questions about practice, drive, and complicated legacies."], [42, "Nina Simone", "American Singer, Pianist & Activist", "1933–2003", "Artistic expression, identity, social engagement", "Eunice Waymon of Tryon, North Carolina, trained as a classical pianist and hoped to become a concert performer, but was rejected by the Curtis Institute, a rejection she attributed to racism. Playing Atlantic City bars to earn money, she became Nina Simone, fusing jazz, blues, folk and classical styles into something entirely her own. After the 1963 killing of Medgar Evers and the Birmingham church bombing, she wrote “Mississippi Goddam,” and became one of the civil rights movement’s fiercest voices. Exploitative contracts, an abusive marriage and bipolar disorder took a heavy toll, and she spent her final years abroad, mainly in France. Her life asks what it costs an artist to refuse to be only entertaining."], [43, "Jay-Z", "American Rapper & Entrepreneur", "Born 1969", "Business ownership, branding, reinvention", "Shawn Carter grew up in Brooklyn’s Marcy Houses and sold drugs as a teenager before committing to music. When major labels passed on him, he co-founded Roc-A-Fella Records and released his debut album, Reasonable Doubt, in 1996. He built a portfolio stretching from Rocawear clothing to spirits brands, the Tidal streaming service and the entertainment company Roc Nation, and in 2019 Forbes named him hiphop’s first billionaire. His lyrics return again and again to ownership, his past, and the meaning of wealth, while critics have questioned some partnerships and the gap between his rhetoric and his deals. His career is a lesson in treating a persona as a business."], [44, "Oprah Winfrey", "American Talk Show Host & Media Executive", "Born 1954", "Communication, ownership, influence", "Born in rural Mississippi to a teenage mother, Oprah Winfrey lived through poverty and abuse before her life steadied under her father’s strict guidance in Nashville. She became the first Black woman to anchor the news at a Nashville station, then turned a struggling Chicago morning show into The Oprah Winfrey Show, which ran nationally for twenty-five years. Unusually for a host, she took ownership of her show through Harpo Productions, giving her control most broadcasters never had. She expanded into film, publishing, an influential book club and her own network, OWN, while drawing criticism for amplifying some dubious health claims. Her life shows how a gift for listening became one of the largest platforms in media."], [45, "Arthur Ashe", "American Tennis Champion & Activist", "1943–1993", "Sportsmanship, education, social responsibility", "Arthur Ashe learned tennis on a segregated playground in Richmond, Virginia, and was mentored by Robert Walter Johnson, the coach who also shaped Althea Gibson. He became the first Black player named to the U.S. Davis Cup team, the first Black man to win the U.S. Open in 1968, and in 1975 he won Wimbledon. Known for his composure, he campaigned against apartheid and was arrested protesting outside the South African embassy. After contracting HIV from a blood transfusion during heart surgery, he made his illness public in 1992 and spent his final months advocating for AIDS awareness. His life is a study in quiet dignity used as public leverage."], [46, "Fela Kuti", "Nigerian Musician & Pioneer of Afrobeat", "1938–1997", "Creativity, political expression, culture", "The son of Funmilayo Ransome-Kuti, Fela was sent to London to study medicine and enrolled instead at Trinity College of Music. A 1969 stay in the United States exposed him to the Black Power movement, and he fused jazz, funk and Yoruba rhythms into Afrobeat, using long songs to attack military rule and corruption. He declared his Lagos compound the independent Kalakuta Republic, which soldiers destroyed in the 1977 raid that fatally injured his mother. Arrested many times, he also drew criticism for his views on women, including marrying twenty-seven women in one ceremony. He died of AIDS-related complications in 1997, leaving one of Africa’s most influential musical legacies."], [47, "Claudette Colvin", "American Civil Rights Pioneer", "1939–2026", "Courage, recognition, historical narratives", "On March 2, 1955, nine months before Rosa Parks, fifteen-year-old Claudette Colvin refused to give up her seat on a Montgomery bus and was dragged off and arrested. Civil rights leaders chose not to build their campaign around her, in part because she was a teenager and soon became pregnant while unmarried. In 1956 she testified as one of four plaintiffs in Browder v. Gayle, the federal case that actually struck down Montgomery’s bus segregation. She moved to New York and worked as a nurse’s aide for decades, largely unrecognized; her juvenile record was expunged only in 2021, and she died in January 2026 at eighty-six. Her story asks who history chooses to remember, and why."], [48, "Septima Poinsette Clark", "American Educator & Civil Rights Activist", "1898–1987", "Grassroots organizing, education", "A teacher for decades in Charleston and on South Carolina’s Sea Islands, Septima Poinsette Clark was fired in 1956 when she refused to give up her NAACP membership under a new state law. At the Highlander Folk School in Tennessee she developed Citizenship Schools that taught adults to read, write, and pass the literacy tests used to block Black voters. Taken over by the SCLC, the schools trained thousands of teachers and prepared many thousands more to register. Martin Luther King Jr. honored her work, yet she later criticized the movement’s male leadership for sidelining women. Her life shows how much political change depends on patient teaching."], [49, "Bayard Rustin", "American Civil Rights Organizer", "1912–1987", "Planning, coalition-building, behind-the-scenes leadership", "Raised by Quaker grandparents in West Chester, Pennsylvania, Bayard Rustin became a committed pacifist and spent more than two years in federal prison as a conscientious objector during World War II. He helped teach Gandhian nonviolence to Martin Luther King Jr. during the Montgomery bus boycott. In 1963 he was the chief organizer of the March on Washington, bringing roughly 250,000 people peacefully to the capital in about two months of planning. Because he was openly gay and had once been a communist, allies often kept him out of public view. He received the Presidential Medal of Freedom posthumously in 2013, a reminder of how much leadership happens offstage."], [50, "Mansa Musa", "Ruler of the Mali Empire", "Reigned c. 1312–c. 1337", "African economic history, wealth, governance", "Mansa Musa ruled the Mali Empire in the early fourteenth century, controlling a vast West African realm rich in gold and positioned on the trans-Saharan trade routes. His pilgrimage to Mecca in 1324, with a caravan carrying enormous quantities of gold, made him famous across the Mediterranean world, and Arab chroniclers reported that his spending depressed the value of gold in Cairo for years. He expanded Mali’s territory and helped make Timbuktu a center of Islamic scholarship, commissioning mosques such as the Djinguereber. Much of what is known comes from later Arabic writers and the 1375 Catalan Atlas, so modern claims about his fortune often outrun the evidence. His reign is a window into how African wealth shaped the medieval world."], [51, "Mary Ellen Pleasant", "American Entrepreneur & Abolitionist", "c. 1814–1904", "Entrepreneurship, networks, independence", "Mary Ellen Pleasant’s early life is uncertain: she may have been born free or enslaved, and accounts disagree about where. She worked with abolitionists in Massachusetts before moving to San Francisco during the Gold Rush, where she built a fortune from boarding houses, investments and quiet partnerships, sometimes passing as white in business. She said she helped finance John Brown’s 1859 raid on Harpers Ferry, and in the 1860s she won a lawsuit against a streetcar company that refused to carry her. Late in life, scandal and a hostile press that branded her a “voodoo queen” destroyed her reputation. Her story is also about how hard a life becomes to see once others have rewritten it."], [52, "William Kamkwamba", "Malawian Inventor & Engineer", "Born 1987", "Resourcefulness, self-education, innovation", "When famine struck Malawi in 2001 and 2002, William Kamkwamba’s family could no longer pay his school fees, so the teenager began teaching himself from books at a village library. Guided by a textbook called Using Energy, he built a wind turbine from scrap, including a tractor fan, bicycle parts and blue-gum poles, to bring electricity to his family’s home. A 2007 TED talk carried his story worldwide, and he later graduated from Dartmouth College. His memoir The Boy Who Harnessed the Wind was adapted into a 2019 film directed by Chiwetel Ejiofor. His story suggests that curiosity, given a library and a junkyard, can be its own education."]];
// [n, title, question, firstWeek, lastWeek]
const BIO_CHAPTERS = [[1, "Identity, Character & Personal Transformation", "What shapes a person’s character, and how do their beliefs change throughout life?", 1, 10], [2, "Entrepreneurship, Business & Wealth", "How do people identify opportunities, build wealth, and make decisions under uncertainty?", 11, 20], [3, "African History, Leadership & Liberation", "How do leaders balance personal convictions with the needs of the people they serve?", 21, 30], [4, "Innovation, Science & Intellectual Achievement", "What does it take to develop exceptional expertise in a field?", 31, 38], [5, "Sports, Entertainment & Cultural Influence", "How do people achieve excellence while navigating public attention and personal challenges?", 39, 46], [6, "Lesser-Known Stories Worth Discovering", "How many important contributions come from people whose names are not widely remembered?", 47, 52]];
const BIO_START = "2026-10-28";


// dated class meetings: [date, start, end, course, room]
const CLASSES = `2026-09-11 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-14 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-15 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-09-15 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-09-15 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-09-16 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-16 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-09-17 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-09-17 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-09-18 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-21 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-22 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-09-22 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-09-22 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-09-23 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-23 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-09-24 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-09-24 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-09-25 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-28 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-29 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-09-29 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-09-29 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-09-30 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-09-30 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-10-01 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-01 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-02 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-10-05 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-10-06 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-06 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-06 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-10-07 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-10-07 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-10-08 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-08 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-09 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-10-12 10:20 11:15 BUSFIN 3500|Schoenbaum Hall 320
2026-10-13 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-13 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-13 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-10-14 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-10-20 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-20 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-20 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-10-21 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-10-22 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-22 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-22 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-10-27 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-27 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-27 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-10-28 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-10-29 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-10-29 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-10-29 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-11-03 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-03 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-03 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-11-04 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-11-05 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-05 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-05 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-11-10 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-10 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-10 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-11-12 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-12 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-12 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-11-17 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-17 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-17 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-11-18 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-11-19 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-19 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-19 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-11-24 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-11-24 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-11-24 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-12-01 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-12-01 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-12-01 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-12-02 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2026-12-03 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-12-03 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-12-03 14:20 15:40 BUSML 3380|Mendenhall Lab 100
2026-12-08 09:35 10:55 BUSMHR 3200H|Gerlach Hall 245
2026-12-08 11:10 12:30 BUSADM 3890H|Gerlach Hall 245
2026-12-08 14:20 15:40 BUSFIN 3220|Sullivant Hall 220
2026-12-09 14:20 15:40 BUSFIN 3220|Schoenbaum Hall 330
2027-01-11 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-01-11 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-01-12 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-12 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-12 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-01-13 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-01-13 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-01-14 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-14 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-14 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-01-19 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-19 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-19 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-01-20 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-01-20 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-01-21 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-21 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-21 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-01-25 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-01-25 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-01-26 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-26 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-26 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-01-27 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-01-27 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-01-28 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-01-28 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-01-28 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-01 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-01 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-02 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-02 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-02 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-03 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-03 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-04 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-04 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-04 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-08 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-08 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-09 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-09 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-09 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-10 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-10 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-11 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-11 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-11 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-15 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-15 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-16 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-16 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-16 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-17 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-17 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-18 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-18 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-18 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-22 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-22 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-23 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-23 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-23 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-02-24 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-02-24 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-02-25 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-02-25 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-02-25 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-01 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-01 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-02 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-02 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-02 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-03 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-03 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-04 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-04 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-04 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-08 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-08 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-09 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-09 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-09 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-10 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-10 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-11 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-11 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-11 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-22 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-22 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-23 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-23 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-23 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-24 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-24 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-25 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-25 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-25 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-29 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-29 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-03-30 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-03-30 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-03-30 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-03-31 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-03-31 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-01 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-01 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-01 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-05 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-05 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-06 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-06 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-06 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-07 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-07 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-08 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-08 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-08 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-12 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-12 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-13 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-13 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-13 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-14 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-14 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-15 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-15 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-15 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-19 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-19 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-20 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-20 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-20 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-21 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-21 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405
2027-04-22 09:35 10:55 BUSOBA 3230H · Ops Mgt|Schoenbaum Hall 215
2027-04-22 11:10 12:30 BUSADM 3890H · Honors Sem|Mason Hall 405
2027-04-22 13:50 14:45 KNSFHP 1157.01 · Golf|PAES Bldg A065
2027-04-26 09:35 10:55 BUSFIN 4211 · Corp Fin|Schoenbaum Hall 205
2027-04-26 11:10 12:30 BUSFIN 4221 · Investments|Mason Hall 405`
.split("\n").map(l=>{
  const [dt, rest] = l.split("|");
  const p = dt.split(" ");
  return {date:p[0], s:p[1], e:p[2], title:p.slice(3).join(" "), loc:rest, kind:"class"};
});

// weekly routine from the Home calendar. 0=Sun … 6=Sat. Stale 2022–23 entries dropped.
const ROUTINE = {
  1:[["05:50","07:20","Gym With Line","gym","2027-01-07"],["07:30","08:35","Get Ready + Breakfast","other","2027-01-07"],
     ["09:00","10:00","Fisher Ambassador — Homework","hw","2027-01-07"],["12:30","12:45","Call Mom","call","2027-01-07"],
     ["13:00","15:00","Lunch + Fisher Ambassador Office Hours","other","2026-12-03"],
     ["16:15","18:15","Homework — Cohort + Bus Law","hw","2027-01-07"],["18:30","19:00","Dinner + Call Dad","call","2027-01-07"],
     ["20:15","21:30","Hold — PowerPoint & Excel","hw","2027-01-07"]],
  2:[["06:00","07:20","Gym With Line","gym","2027-01-07"],["07:20","08:45","Get Ready & Breakfast","other","2027-01-07"],
     ["12:35","13:05","Call Mom","call","2027-01-07"],["13:00","14:00","Lunch — Cohort HW & Bus Law","hw","2027-01-07"],
     ["13:45","15:00","Fisher consulting in Thailand","other","2026-10-07"],
     ["16:00","17:15","Break","other","2027-01-07"],["17:20","17:30","Call Dad","call","2027-01-07"],
     ["17:45","19:45","Cohort Homework or Business Law","hw","2027-01-07"],
     ["20:00","21:00","Dinner / Call Dad + PowerPoint & Excel","hw","2027-01-07"]],
  3:[["08:00","08:30","Wake Up — Get Ready","other","2027-01-07"],["09:05","10:05","Fisher Ambassador — Read Book","hw","2027-01-07"],
     ["12:30","12:45","Call Mom","call","2027-01-07"],["13:00","14:00","Lunch — Fisher Ambassador + Bus Law HW","hw","2027-01-07"],
     ["16:45","17:00","Call Dad","call","2027-01-07"],["17:15","18:15","Insurance Homework","hw","2027-01-07"],
     ["19:00","20:00","NABA Meeting / Dinner","other","2026-12-04"]],
  4:[["05:50","07:20","Gym With Line","gym","2027-01-07"],["12:00","15:00","Fisher Ambassador — Bus Finance HW + Bus Law notes","hw","2027-01-07"],
     ["12:40","13:00","Call Mom","call","2027-01-07"],["16:10","17:35","Relax","other","2027-01-07"],
     ["18:00","19:30","Homework — Bus Law / Insurance / Bus Finance","hw","2027-01-07"],
     ["19:45","20:00","Dinner / Call Dad","call","2027-01-07"],["20:15","21:30","Hold — PowerPoint & Excel","hw","2027-01-07"]],
  5:[["05:50","07:20","Gym With Line","gym","2027-01-07"],["09:00","10:00","Fisher Ambassador — Insurance reading","hw","2027-01-07"],
     ["12:30","12:45","Call Mom","call","2027-01-07"],["13:00","15:50","Fisher Ambassador — Insurance + Bus Finance","hw","2027-01-07"],
     ["16:15","17:15","Relax","other","2027-01-07"],["17:30","17:45","Call Dad","call","2027-01-07"],["18:00","22:00","Line","other","2027-01-07"]],
  6:[["12:00","13:25","Grocery Shopping","other","2027-01-07"],["14:00","16:00","Insurance / Bus Finance / Law / Cohort","hw","2027-01-07"],
     ["16:15","17:15","Clean Room","other","2027-01-07"],["18:00","19:30","Law + BUSFIN Homework","hw","2027-01-07"],
     ["20:15","21:45","Hold — PowerPoint & Excel","hw","2027-01-07"]],
  0:[["16:00","20:00","Meal Prep","other","2027-01-07"],["20:30","21:30","Law + BUSFIN SmartBook — Cohort Homework","hw","2027-01-07"]]
};

// Spring 2027 routine, Jan 8 – May 6 (Mike's written schedule, Dec 25 2026). Rows: [start,end,title,kind,until,from,skipDates?].
// Wall Street Prep sessions follow the prep plan phases; none during spring break (Mar 10–21). After May 6: Japan, no routine.
const ROUTINE_SPRING = {
  1:[
    ["05:30", "07:10", "Gym With Line", "gym", "2027-05-06", "2027-01-08"],
    ["07:10", "08:00", "Shower + Breakfast", "other", "2027-05-06", "2027-01-08"],
    ["08:00", "08:35", "Read financial news", "other", "2027-05-06", "2027-01-08"],
    ["08:35", "09:10", "Book reading", "other", "2027-05-06", "2027-01-08"],
    ["12:30", "12:50", "Lunch + Call Mom", "call", "2027-05-06", "2027-01-08"],
    ["13:00", "16:00", "Fisher Ambassador", "other", "2027-05-06", "2027-01-08"],
    ["16:00", "17:00", "Personal time", "other", "2027-05-06", "2027-01-08", ["2027-01-11", "2027-01-25"]],
    ["17:00", "17:10", "Call Dad", "call", "2027-05-06", "2027-01-08", ["2027-01-11", "2027-01-25"]],
    ["17:15", "19:15", "Homework — Corp Fin + Investments", "hw", "2027-05-06", "2027-01-08", ["2027-01-11", "2027-01-25"]],
    ["19:15", "20:00", "Dinner + break", "other", "2027-05-06", "2027-01-08"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-03-09", "2027-01-08"],
    ["20:00", "21:30", "Homework (spring break — no Wall Street Prep)", "hw", "2027-03-21", "2027-03-10"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-05-06", "2027-03-22"],
    ["21:30", "22:00", "Wind down", "other", "2027-05-06", "2027-01-08"]
  ],
  2:[
    ["05:30", "07:10", "Gym With Line", "gym", "2027-05-06", "2027-01-08"],
    ["07:10", "08:00", "Shower + Breakfast", "other", "2027-05-06", "2027-01-08"],
    ["08:00", "08:35", "Read financial news", "other", "2027-05-06", "2027-01-08"],
    ["08:35", "09:10", "Book reading", "other", "2027-05-06", "2027-01-08"],
    ["12:30", "12:50", "Lunch + Call Mom", "call", "2027-05-06", "2027-01-08"],
    ["12:50", "13:50", "Personal time / light review", "other", "2027-05-06", "2027-01-08"],
    ["15:00", "17:00", "Online — Financial Data (BUSFIN 4201)", "hw", "2027-05-06", "2027-01-08"],
    ["17:00", "17:10", "Call Dad", "call", "2027-05-06", "2027-01-08"],
    ["17:10", "18:00", "Dinner", "other", "2027-05-06", "2027-01-08"],
    ["18:00", "19:30", "Homework — Ops Mgt + Honors Sem", "hw", "2027-05-06", "2027-01-08"],
    ["19:30", "20:00", "Break", "other", "2027-05-06", "2027-01-08"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-03-09", "2027-01-08"],
    ["20:00", "21:30", "Homework (spring break — no Wall Street Prep)", "hw", "2027-03-21", "2027-03-10"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-05-06", "2027-03-22"],
    ["21:30", "22:00", "Wind down", "other", "2027-05-06", "2027-01-08"]
  ],
  3:[
    ["08:00", "09:10", "Wake up + get ready (recovery day)", "other", "2027-05-06", "2027-01-08"],
    ["12:30", "12:50", "Lunch + Call Mom", "call", "2027-05-06", "2027-01-08"],
    ["12:50", "13:30", "Break", "other", "2027-05-06", "2027-01-08"],
    ["13:30", "15:00", "Wall Street Prep — Excel Crash Course", "hw", "2027-01-31", "2027-01-08"],
    ["13:30", "15:00", "Wall Street Prep — Financial Statement Modeling", "hw", "2027-03-09", "2027-02-01"],
    ["13:30", "15:00", "Wall Street Prep — LBO Modeling", "hw", "2027-04-18", "2027-03-22"],
    ["13:30", "15:00", "Wall Street Prep — supplementary courses (if ahead)", "hw", "2027-04-26", "2027-04-19"],
    ["13:30", "15:00", "Wall Street Prep — final review (optional, exams first)", "hw", "2027-05-06", "2027-04-27"],
    ["15:00", "15:30", "Break", "other", "2027-05-06", "2027-01-08"],
    ["15:30", "17:00", "Homework — Corp Fin + Investments", "hw", "2027-05-06", "2027-01-08"],
    ["17:00", "17:10", "Call Dad", "call", "2027-05-06", "2027-01-08"],
    ["17:10", "18:00", "Dinner + prep for NABA", "other", "2027-05-06", "2027-01-08"],
    ["18:00", "20:00", "NABA Meeting", "other", "2027-05-06", "2027-01-08"],
    ["20:10", "21:30", "Homework (academic only)", "hw", "2027-05-06", "2027-01-08"],
    ["21:30", "22:00", "Wind down", "other", "2027-05-06", "2027-01-08"]
  ],
  4:[
    ["05:30", "07:10", "Gym With Line", "gym", "2027-05-06", "2027-01-08"],
    ["07:10", "08:00", "Shower + Breakfast", "other", "2027-05-06", "2027-01-08"],
    ["08:00", "08:35", "Read financial news", "other", "2027-05-06", "2027-01-08"],
    ["08:35", "09:10", "Book reading", "other", "2027-05-06", "2027-01-08"],
    ["12:30", "12:50", "Lunch + Call Mom", "call", "2027-05-06", "2027-01-08"],
    ["12:50", "13:50", "Break / light review", "other", "2027-05-06", "2027-01-08"],
    ["15:00", "17:00", "Online — Global Finance (BUSFIN 4250)", "hw", "2027-05-06", "2027-01-08"],
    ["17:00", "17:10", "Call Dad", "call", "2027-05-06", "2027-01-08"],
    ["17:10", "18:00", "Dinner + personal time", "other", "2027-05-06", "2027-01-08"],
    ["18:00", "19:30", "Homework — Ops Mgt + Honors Sem", "hw", "2027-05-06", "2027-01-08"],
    ["19:30", "20:00", "Break", "other", "2027-05-06", "2027-01-08"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-03-09", "2027-01-08"],
    ["20:00", "21:30", "Homework (spring break — no Wall Street Prep)", "hw", "2027-03-21", "2027-03-10"],
    ["20:00", "21:30", "Homework / Wall Street Prep", "hw", "2027-05-06", "2027-03-22"],
    ["21:30", "22:00", "Wind down", "other", "2027-05-06", "2027-01-08"]
  ],
  5:[
    ["08:00", "10:00", "Wake up + breakfast (recovery day)", "other", "2027-05-06", "2027-01-08"],
    ["10:00", "12:00", "Wall Street Prep — Excel Crash Course", "hw", "2027-01-31", "2027-01-08"],
    ["10:00", "12:00", "Wall Street Prep — Financial Statement Modeling", "hw", "2027-03-09", "2027-02-01"],
    ["10:00", "12:00", "Wall Street Prep — LBO Modeling", "hw", "2027-04-18", "2027-03-22"],
    ["10:00", "12:00", "Wall Street Prep — supplementary courses (if ahead)", "hw", "2027-04-26", "2027-04-19"],
    ["10:00", "12:00", "Wall Street Prep — final review (optional, exams first)", "hw", "2027-05-06", "2027-04-27"],
    ["12:00", "12:30", "Break", "other", "2027-05-06", "2027-01-08"],
    ["12:30", "12:50", "Lunch + Call Mom", "call", "2027-05-06", "2027-01-08"],
    ["13:00", "16:00", "Fisher Ambassador", "other", "2027-05-06", "2027-01-08"],
    ["16:00", "17:00", "Personal time", "other", "2027-05-06", "2027-01-08"],
    ["17:00", "17:10", "Call Dad", "call", "2027-05-06", "2027-01-08"],
    ["17:10", "18:00", "Dinner + relax", "other", "2027-05-06", "2027-01-08"],
    ["18:00", "19:30", "Homework / Wall Street Prep", "hw", "2027-03-09", "2027-01-08"],
    ["18:00", "19:30", "Homework (spring break — no Wall Street Prep)", "hw", "2027-03-21", "2027-03-10"],
    ["18:00", "19:30", "Homework / Wall Street Prep", "hw", "2027-05-06", "2027-03-22"],
    ["20:00", "22:00", "Line", "other", "2027-05-06", "2027-01-08"]
  ],
  6:[
    ["10:00", "11:30", "Wall Street Prep practice — Excel Crash Course", "hw", "2027-01-31", "2027-01-08"],
    ["10:00", "11:30", "Wall Street Prep practice — Financial Statement Modeling", "hw", "2027-03-09", "2027-02-01"],
    ["10:00", "11:30", "Wall Street Prep practice — LBO Modeling", "hw", "2027-04-18", "2027-03-22"],
    ["10:00", "11:30", "Wall Street Prep practice — supplementary courses (if ahead)", "hw", "2027-04-26", "2027-04-19"],
    ["10:00", "11:30", "Wall Street Prep practice — final review (optional, exams first)", "hw", "2027-05-06", "2027-04-27"],
    ["11:30", "12:00", "Lunch + break", "other", "2027-05-06", "2027-01-08"],
    ["12:00", "15:00", "Homework — assignments, projects, online classes, exam prep", "hw", "2027-05-06", "2027-01-08"],
    ["16:15", "17:15", "Clean Room", "other", "2027-05-06", "2027-01-08"]
  ],
  0:[
    ["09:00", "11:30", "Homework — get ahead + exam prep", "hw", "2027-05-06", "2027-01-08"],
    ["11:30", "12:00", "Break", "other", "2027-05-06", "2027-01-08"],
    ["12:00", "16:00", "Meal Prep", "other", "2027-05-06", "2027-01-08"],
    ["16:00", "17:00", "Rest + personal errands", "other", "2027-05-06", "2027-01-08"],
    ["17:00", "18:30", "Review + prep for the week", "hw", "2027-05-06", "2027-01-08"],
    ["18:30", "19:00", "Weekly planning — exams, assignments, work, internship prep", "other", "2027-05-06", "2027-01-08"]
  ]
};
for(const d in ROUTINE_SPRING) ROUTINE[d] = [...(ROUTINE[d]||[]), ...ROUTINE_SPRING[d]];

// dated one-offs from the Home calendar
const ONEOFFS = [
  {date:"2027-01-11", s:"16:30", e:"17:30", title:"Meeting with King (tentative)", kind:"meeting"},
  {date:"2027-01-11", s:"17:30", e:"17:40", title:"Call Dad", kind:"call"},
  {date:"2027-01-11", s:"17:45", e:"19:15", title:"Homework — Corp Fin + Investments", kind:"hw"},
  {date:"2027-01-25", s:"16:30", e:"17:30", title:"Meeting with King (tentative)", kind:"meeting"},
  {date:"2027-01-25", s:"17:30", e:"17:40", title:"Call Dad", kind:"call"},
  {date:"2027-01-25", s:"17:45", e:"19:15", title:"Homework — Corp Fin + Investments", kind:"hw"},
  {date:"2026-09-11", s:"13:00", e:"16:00", title:"Fisher Ambassador Open House", kind:"other"},
  {date:"2026-09-14", s:"13:00", e:"16:00", title:"Fisher Ambassador Open House", kind:"other"},
  {date:"2026-09-28", s:"13:00", e:"16:00", title:"Fisher Ambassador Open House", kind:"other"}
];

// registrar deadlines (Autumn 2026 calendar), next ~10 weeks
const REGISTRAR = [
  ["2026-09-11","Late Payment Fee increases — $300 total · Autumn semester, sessions"],
  ["2026-09-18","Last day to drop online without a “W” · 50% refund · audit/pass-non-pass · TOPP enrollment"],
  ["2026-09-25","Last day to drop without petition · Grade Forgiveness petition — 7-week session 1"],
  ["2026-10-12","Last day of classes — 7-week session 1"],
  ["2026-10-13","Final examinations — 7-week session 1"],
  ["2026-10-15","Autumn Break — no classes"],
  ["2026-10-19","First day of classes — 7-week session 2 (BUSML 3380 begins)"],
  ["2026-10-30","Last day to drop Autumn course without petition · Grade Forgiveness"],
  ["2026-11-11","Veterans Day — no classes"],
  ["2026-11-25","Thanksgiving Break begins"]
];

const TOPICS = [
  ["fed","Federal Reserve","Policy rate, the Chair, the reaction function."],
  ["rates","Interest rates","Where the policy rate is and where it's priced to go."],
  ["treasuries","Treasury yields","The risk-free curve everything else is priced off."],
  ["inflation","Inflation","CPI, PCE, and what's driving the prints."],
  ["credit-spreads","Credit spreads","Compensation over Treasuries for taking corporate risk."],
  ["lev-loans","Leveraged loans","Floating-rate senior debt of sub-IG borrowers."],
  ["hy","High-yield bonds","Fixed-rate junk. Duration plus credit risk."],
  ["private-credit","Private credit","Non-bank direct lending. Now the same size as the loan market."],
  ["lbo","Leveraged buyouts","The deals that create the debt."],
  ["sponsors","PE sponsors","Apollo, Blackstone, KKR and the rest."],
  ["refi","Refinancing","Rolling maturities forward. Gets hard when rates rise."],
  ["repricing","Repricing","Cutting the spread on existing loans when demand is hot."],
  ["defaults","Defaults","Missed payments, restructurings, LMEs."],
  ["distressed","Distressed credit","Debt trading below par on real impairment risk."],
  ["ratings","Ratings","Moody's / S&P / Fitch and where the cliffs are."],
  ["cap-structure","Capital structure","Who gets paid first when it goes wrong."],
  ["lme","Liability management","Uptiers, drop-downs, and the other ways debt gets restructured outside bankruptcy."],
  ["recoveries","Recoveries","What lenders actually get back. The other half of expected loss."],
  ["issuance","Debt issuance","Supply: who's borrowing, how much, at what price."],
  ["clo","CLOs","The biggest buyer of leveraged loans."]
];

// The mental model, in Mike's own words. Story `chain` arrays may use these
// slugs or the finer-grained ones below; both render.
const CHAIN = ["macro","rates","credit-conditions","borrower-fundamentals","cap-structure","financing","transactions"];
const CHAIN_LABEL = {
  macro:"Macro", rates:"Rates", 'credit-conditions':"Credit conditions",
  'borrower-fundamentals':"Borrower fundamentals", 'cap-structure':"Capital structure",
  financing:"Financing decisions", transactions:"Transactions",
  // finer-grained slugs kept valid so older stories still read
  inflation:"Inflation", fed:"Fed expectations", treasuries:"Treasury yields",
  'credit-spreads':"Spreads", refi:"Refinancing", defaults:"Defaults"};

/* ============================================================
   helpers
   ============================================================ */
const $ = s => document.querySelector(s);
const esc = s => String(s==null?"":s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtDay = d => new Intl.DateTimeFormat("en-US",{timeZone:TZ,weekday:"long",month:"long",day:"numeric"}).format(d);
function todayISO(){ return new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(new Date()); }
function weekdayIdx(iso){ const d=new Date(iso+"T12:00:00Z"); return d.getUTCDay(); }
function addDays(iso,n){ const d=new Date(iso+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
function dayDiff(a,b){ return Math.round((new Date(b+"T12:00:00Z")-new Date(a+"T12:00:00Z"))/864e5); }
function t12(hm){ if(!hm) return ""; let [h,m]=hm.split(":").map(Number); const ap=h>=12?"PM":"AM"; h=h%12||12; return `${h}:${String(m).padStart(2,"0")} ${ap}`; }
function mins(hm){ const [h,m]=hm.split(":").map(Number); return h*60+m; }
function nowMins(){ const p=new Intl.DateTimeFormat("en-GB",{timeZone:TZ,hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date()); return mins(p); }
function niceDate(iso){ if(!iso) return ""; return new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric"}).format(new Date(iso+"T12:00:00Z")); }

/* ============================================================
   state
   ============================================================ */
const TODAY = todayISO();
let DB = null;
let stories = [];      // news archive
let inbox = [];        // notes / tasks / reminders
let assignments = [];  // from the spreadsheet, seeded by Claude
let quotes = [];       // daily stoic archive, newest first
let brief = null;      // latest morning brief
let markets = null;    // rates + credit snapshot
let equities = null;   // S&P 500 / Nasdaq / Dow with YTD
let books = [];        // Mike's book list (manual)
let bioDone = {};      // biography habit: {week: date checked}
let bioLoaded = false;
let meta = {};         // sync status
let events = [];       // Mike's own calendar events (Looking Ahead), incl. recurring
let caledits = {days:{}, from:{}};
let alerts = [];       // Google Alerts hits written by the morning run (alerts/<id>)
let alertFeeds = [];   // state/alertfeeds.feeds: [{topic, url, added}]
let fileBrief = null;  // backup copy of today's brief from brief.json (see loadFileBrief)
let alertsAll = false, alertsRecent = [], alertsOld = [], alertsOldLoaded = false;
function mergeAlerts(){ const m=new Map(); alertsOld.forEach(a=>m.set(a.id,a)); alertsRecent.forEach(a=>m.set(a.id,a)); alerts=[...m.values()]; renderAlerts(); }  // Mike's changes to the built-in calendar: hidden for a day / from a date on
let activeTopic = null, activeAuthor = null, activeNode = null, activeSource = null;

/* ============================================================
   schedule for a given day
   ============================================================ */
const WD = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
// does one of Mike's events happen on this date?
function evDays(ev){ const r=ev.repeat||{}; return (r.days&&r.days.length) ? r.days.map(Number) : [weekdayIdx(ev.date)]; }
function evOccurs(ev, iso){
  if(!ev || !ev.date || iso < ev.date) return false;
  const r = ev.repeat;
  if(!r || !r.freq) return ev.endDate && ev.endDate > ev.date ? iso <= ev.endDate : iso===ev.date;
  if(r.until && iso > r.until) return false;
  if((ev.skip||[]).includes(iso)) return false;
  const wd = weekdayIdx(iso);
  if(r.freq==="daily") return true;
  if(r.freq==="weekdays") return wd>=1 && wd<=5;
  if(r.freq==="weekly") return evDays(ev).includes(wd);
  if(r.freq==="biweekly"){
    if(!evDays(ev).includes(wd)) return false;
    const w0=addDays(ev.date,-weekdayIdx(ev.date)), w1=addDays(iso,-wd);
    return (dayDiff(w0,w1)/7)%2===0;
  }
  if(r.freq==="monthly") return iso.slice(8)===ev.date.slice(8);
  return false;
}
function repeatText(r, date){
  if(!r || !r.freq) return "";
  const days = (r.days&&r.days.length?r.days:[weekdayIdx(date)]).map(Number).sort().map(d=>WD[d]).join(", ");
  let t = {daily:"Every day", weekdays:"Every weekday", weekly:`Weekly on ${days}`, biweekly:`Every 2 weeks on ${days}`,
           monthly:`Monthly on day ${Number((date||"").slice(8))}`}[r.freq] || "";
  if(r.until) t += ` until ${niceDate(r.until)}`;
  return t;
}
// everything on the calendar for a day: the built-in Autumn / Home calendars (minus anything
// Mike removed) plus his own events. No free blocks here.
function busyItems(iso){
  const out = [];
  const wd = weekdayIdx(iso);
  const hiddenDay = (caledits.days||{})[iso] || [];
  const from = caledits.from || {};
  const keep = (bkey, skey) => !hiddenDay.includes(bkey) && !(from[skey] && iso >= from[skey]);
  CLASSES.filter(c=>c.date===iso).forEach(c=>{
    const skey=`c|${c.title}|${wd}|${c.s}`, bkey=`c|${iso}|${c.s}|${c.title}`;
    if(!keep(bkey,skey)) return;
    const last = CLASSES.filter(x=>x.title===c.title && x.s===c.s && weekdayIdx(x.date)===wd).map(x=>x.date).sort().pop();
    out.push({s:c.s,e:c.e,title:c.title,meta:c.loc,kind:"class",src:"builtin",cal:(c.date>="2027-01-01"?"Spring 2027 calendar":"Autumn 2026 calendar"),occ:iso,bkey,skey,recurring:true,until:last});
  });
  ONEOFFS.filter(o=>o.date===iso).forEach(o=>{
    const skey=`o|${o.date}|${o.s}|${o.title}`;
    if(!keep(skey,skey)) return;
    out.push({s:o.s,e:o.e,title:o.title,meta:"",kind:o.kind,src:"builtin",cal:"Home calendar",occ:iso,bkey:skey,skey,recurring:false});
  });
  (ROUTINE[wd]||[]).forEach(r=>{
    if(r[4] && iso > r[4]) return;
    if(r[5] && iso < r[5]) return;   // starts later (spring rows)
    if(r[6] && r[6].includes(iso)) return;   // skipped on these dates
    const skey=`r|${wd}|${r[0]}|${r[2]}`, bkey=`${skey}|${iso}`;
    if(!keep(bkey,skey)) return;
    out.push({s:r[0],e:r[1],title:r[2],meta:"",kind:r[3],src:"builtin",cal:"Home calendar",occ:iso,bkey,skey,recurring:true,until:r[4]||null});
  });
  events.forEach(ev=>{
    if(!ev.s || !ev.e || !evOccurs(ev, iso)) return;
    // multi-day event: start time on the first day, end time on the last, whole days between
    const multi = !(ev.repeat&&ev.repeat.freq) && ev.endDate && ev.endDate > ev.date;
    const span = multi ? dayDiff(ev.date, ev.endDate)+1 : 1, nth = multi ? dayDiff(ev.date, iso)+1 : 1;
    const ds = multi && iso!==ev.date ? "00:00" : ev.s, de = multi && iso!==ev.endDate ? "23:59" : ev.e;
    out.push({s:ds,e:de,multi,span,nth,title:(ev.title||"(untitled)")+(multi?` (day ${nth} of ${span})`:""),meta:ev.loc||"",notes:ev.notes||"",kind:ev.kind||"meeting",src:"ev",id:ev.id,
              cal:"Added by you",occ:iso,recurring:!!(ev.repeat&&ev.repeat.freq),rtext:repeatText(ev.repeat, ev.date)});
  });
  out.sort((a,b)=>mins(a.s)-mins(b.s) || mins(a.e)-mins(b.e));
  return out;
}
/* ---- Attention types (Dec 2026): what kind of time each block is, not just whether it's empty ----
   deep = demanding work · light = interruptible tasks · low = admin only · rel / leisure = protected (never offered work)
   open = an unplanned gap (optional suggestions only) · busy = committed (class, gym, meetings, getting ready) */
const ATT = {deep:"Deep focus", light:"Interruptible", low:"Low energy", rel:"Relationship", leisure:"Leisure", open:"Unplanned", busy:"Committed"};
function attentionOf(x, iso){
  const t = String(x.title||"").toLowerCase(), s = mins(x.s);
  // gaps: weekends are protected free time (Mike's schedule keeps Saturday afternoons and Sunday evenings free)
  if(x.kind==="free") return s >= 21*60 ? "low" : (iso && [0,6].includes(weekdayIdx(iso))) ? "leisure" : "open";
  if(x.kind==="gym" || x.kind==="class") return "busy";
  if(x.kind==="call" || /call (mom|dad)|\bline\b|king|family/.test(t)) return "rel";
  if(x.kind==="meeting" || /naba|meeting/.test(t)) return "busy";
  if(/meal prep/.test(t)) return "busy";
  if(/wind down|weekly planning|errands|clean room|grocer|bills?\b|admin/.test(t)) return "low";
  if(/fisher ambassador|light review|office hours|financial news/.test(t)) return "light";
  if(/personal time|relax|\bbreak\b|dinner|lunch|\brest\b|book reading|leisure/.test(t)) return "leisure";
  if(/shower|breakfast|get ready|wake up/.test(t)) return "busy";
  if(x.kind==="hw" || /wall street prep|homework|study|\bprep\b|online|review|exam/.test(t)) return s >= 21*60+15 ? "low" : "deep";
  return "busy";
}
function attentionSplit(items, iso){
  const m = {deep:0, light:0, low:0, rel:0, leisure:0, open:0, busy:0};
  items.forEach(x=>{ m[attentionOf(x, iso)] += Math.max(0, mins(x.e)-mins(x.s)); });
  return m;
}
function hmTxt(m){ return m>=60 ? `${Math.floor(m/60)}h${m%60?" "+(m%60)+"m":""}` : `${m}m`; }

function scheduleFor(iso){
  const out = busyItems(iso);

  // free blocks ≥ 45 min between 08:00 and 22:00
  const hm = m => `${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;
  const dur = m => [Math.floor(m/60)?Math.floor(m/60)+"h":"", m%60?(m%60)+"m":""].filter(Boolean).join(" ");
  const withFree=[]; let cursor=8*60;
  for(const ev of out){
    const s=mins(ev.s);
    if(s-cursor>=45 && s<=22*60)
      withFree.push({s:hm(cursor), e:ev.s, title:`Free — ${dur(s-cursor)}`, meta:"", kind:"free"});
    cursor=Math.max(cursor,mins(ev.e));
    withFree.push(ev);
  }
  if(22*60-cursor>=45)
    withFree.push({s:hm(cursor), e:"22:00", title:`Free — ${dur(22*60-cursor)}`, meta:"", kind:"free"});
  return withFree;
}

/* ============================================================
   assignments
   ============================================================ */
// a dropped course stays in the archive but is never active work
function isDropped(a){
  return a.inactive === true || (meta.inactiveCourses||[]).includes(a.course);
}
function assignBuckets(){
  const live = assignments.filter(a=>!isDropped(a));
  const open = live.filter(a=>!a.done);
  const tom = addDays(TODAY,1);
  return {
    dropped: assignments.filter(isDropped).sort((a,b)=>(a.due||"").localeCompare(b.due||"")),
    live,
    today: open.filter(a=>a.due===TODAY),
    tomorrow: open.filter(a=>a.due===tom),
    soon: open.filter(a=>a.due>tom).sort((a,b)=>(a.due||"").localeCompare(b.due||"")),
    // Mike's rule (2026-10-29): once an assignment's due date has passed (ET), it leaves the
    // to-do list entirely — no Overdue group, no Today, no counts. The row itself is untouched
    // and stays visible only under the collapsed "Past due" group on the Assignments tab.
    overdue: [],
    pastDue: open.filter(a=>a.due && a.due<TODAY).sort((a,b)=>(b.due||"").localeCompare(a.due||"")),
    done: live.filter(a=>a.done).sort((a,b)=>(b.due||"").localeCompare(a.due||""))
  };
}
// an assignment due later earns a place on Today only when workload × time left says so
function worthStartingToday(a){
  if(!a.due) return false;
  const d = dayDiff(TODAY,a.due);
  if(d<=0) return true;
  const hrs = Number(a.hours)||0;
  if(a.type==="exam" && d<=5) return true;
  if(hrs>=3 && d<=3) return true;
  if(hrs>=6 && d<=6) return true;
  return d===1;
}

/* ============================================================
   chain vocabulary — legacy slugs map to the nearest node so
   stories filed before 2026-09-11 still count. Nothing invented.
   ============================================================ */
const LEGACY_NODE = {
  inflation:"macro", fed:"rates", treasuries:"rates",
  "credit-spreads":"credit-conditions", refi:"financing", defaults:"borrower-fundamentals"
};
function storyNodes(s){
  const out = new Set();
  (s.chain||[]).forEach(c => out.add(LEGACY_NODE[c] || c));
  return [...out];
}
// category label for a story, from its real tags, most specific first
const TAG_CAT = {
  lbo:"LBO", sponsors:"LBO", "private-credit":"PRIVATE CREDIT", distressed:"DISTRESS",
  lme:"LIABILITY MGMT", "lev-loans":"LEVFIN", hy:"LEVFIN", clo:"LEVFIN",
  defaults:"CREDIT", "credit-spreads":"CREDIT", ratings:"CREDIT", recoveries:"CREDIT",
  refi:"CREDIT", repricing:"CREDIT", issuance:"CREDIT", "cap-structure":"CREDIT",
  rates:"RATES", treasuries:"RATES", fed:"RATES", inflation:"MACRO", macro:"MACRO"
};
// the story's own tag order carries the intent: the first mapped tag wins
function storyCat(s){
  for(const tag of (s.tags||[])) if(TAG_CAT[tag]) return TAG_CAT[tag];
  return "MACRO";
}
const PUBLISHERS = [["Apollo","apollo"],["Fitch","fitch"],["Houlihan Lokey","houlihan"],
  ["Federal Reserve","federalreserve"],["Treasury","treasury.gov"],["BLS","bls.gov"],
  ["FRED","fred.stlouisfed"],["Yahoo Finance","finance.yahoo"],["CNBC","cnbc"],
  ["Morning Brew","morningbrew"],["PitchBook","pitchbook"]];
function storyPubs(s){
  const blob = (s.sources||[]).map(x=>((x.name||"")+" "+(x.url||"")).toLowerCase()).join(" ");
  return PUBLISHERS.filter(([,needle])=>blob.includes(needle)).map(([name])=>name);
}
function clip(t,n){ t=String(t||""); return t.length>n ? t.slice(0,n-1).replace(/[\s,;:.]+$/,"")+"…" : t; }

/* ============================================================
   hero + stat cards
   ============================================================ */
function todayItems(){ return scheduleFor(TODAY); }
function overlapsIn(items){
  const busy = items.filter(i=>i.kind!=="free");
  return busy.filter(it => busy.some(o => o!==it && mins(o.s)<mins(it.e) && mins(it.s)<mins(o.e)));
}
function renderHero(){
  $("#hero-day").textContent = fmtDay(new Date());
  const items = todayItems();
  const busy = items.filter(i=>i.kind!=="free");
  const clash = overlapsIn(items);
  const b = assignBuckets();
  const bits = [];
  bits.push(`${busy.length} commitment${busy.length===1?"":"s"}`);
  if(clash.length) bits.push(`${clash.length/2>=1?Math.round(clash.length/2):1} scheduling conflict`);
  const nextExam = b.live.filter(a=>!a.done && a.type==="exam" && a.due && a.due>=TODAY)
    .sort((x,y)=>x.due.localeCompare(y.due))[0];
  if(nextExam) bits.push(`${nextExam.course} ${nextExam.name} in ${dayDiff(TODAY,nextExam.due)}d`);
  $("#hero-sub").textContent = bits.join("  ·  ");
}
function ring(pct, label){
  const r=19, c=2*Math.PI*r, off=c*(1-Math.max(0,Math.min(1,pct)));
  return `<svg class="ring" width="50" height="50" viewBox="0 0 50 50" aria-hidden="true">
    <circle cx="25" cy="25" r="${r}" fill="none" stroke="rgba(120,80,150,.16)" stroke-width="4"/>
    <circle cx="25" cy="25" r="${r}" fill="none" stroke="url(#rg)" stroke-width="4" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 25 25)"/>
    <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e845c9"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs>
    <text x="25" y="29" text-anchor="middle">${esc(label)}</text></svg>`;
}
function renderStats(){
  const items = todayItems();
  const busy = items.filter(i=>i.kind!=="free");
  const free = items.filter(i=>i.kind==="free");
  const freeMin = free.reduce((n,f)=>n+(mins(f.e)-mins(f.s)),0);
  const nm = nowMins();
  const b = assignBuckets();
  const focus = focusList();
  // day elapsed, bounded by the day's own first and last commitment
  let pct = 0, ringLabel = "—";
  if(busy.length){
    const s0 = Math.min(...busy.map(x=>mins(x.s))), e0 = Math.max(...busy.map(x=>mins(x.e)));
    pct = (nm - s0) / Math.max(1, e0 - s0);
    ringLabel = `${Math.round(Math.max(0,Math.min(1,pct))*100)}%`;
  }
  const next = busy.filter(x=>mins(x.s)>nm).sort((x,y)=>mins(x.s)-mins(y.s))[0];
  const live = busy.find(x=>mins(x.s)<=nm && nm<mins(x.e));
  let nextV, nextS;
  if(live){ nextV = "NOW"; nextS = `${live.title} · until ${t12(live.e)}`; }
  else if(next){
    const d = mins(next.s)-nm;
    nextV = d>=60 ? `${Math.floor(d/60)}h ${d%60}m` : `${d}m`;
    nextS = `${next.title} · ${t12(next.s)}`;
  } else { nextV = "—"; nextS = "Nothing else scheduled today"; }
  const cards = [
    {l:"Today", v:String(busy.length), s:`${free.length} open gap${free.length===1?"":"s"} · ${overlapsIn(items).length?"conflict on the calendar":"no conflicts"}`,
     ring:busy.length?ring(pct, ringLabel):""},
    {l:"Focus", v:String(focus.length), s: focus.length ? clip(focus[0].course+" "+focus[0].name, 42) : "Nothing needs attention today",
     cls: b.overdue.length ? "alert" : (focus.length?"accent":"")},
    {l:"Next", v:nextV, s:clip(nextS,46), small: nextV.length>4},
    (()=>{ const at = attentionSplit(items, TODAY), prot = at.rel+at.leisure;
      const parts = [at.light?`Light ${hmTxt(at.light)}`:"", at.low?`Admin ${hmTxt(at.low)}`:"", prot?`Protected ${hmTxt(prot)}`:"", at.open?`Unplanned ${hmTxt(at.open)}`:""].filter(Boolean);
      return {l:"Deep focus", v: hmTxt(at.deep), s: parts.join(" · ") || "Nothing planned today"}; })()
  ];
  $("#stats").innerHTML = cards.map(c=>`
    <div class="card stat ${c.cls||""}">
      <div class="body"><div class="lbl">${esc(c.l)}</div>
        <div class="v ${c.small?"sm":""}">${esc(c.v)}</div>
        <div class="s">${esc(c.s)}</div></div>
      ${c.ring||""}
    </div>`).join("");
}

/* ============================================================
   timeline
   ============================================================ */
const TL_START = 6*60, TL_END = 23*60;
// Spring 2027 class colors (Mike's clematis palette, Dec 25 2026). One color per class, used on
// the calendar, Today and the Assignments tab so a class reads the same everywhere.
const COURSE_COLORS = {
  "BUSFIN 4211":    {short:"Corp Fin",    c:"#8E6EB7", ink:"#FFFFFF"},
  "BUSFIN 4221":    {short:"Investments", c:"#2F6A28", ink:"#FFFFFF"},
  "BUSOBA 3230H":   {short:"Ops Mgt",     c:"#A46D7D", ink:"#FFFFFF"},
  "BUSADM 3890H":   {short:"Honors Sem",  c:"#B1A8DE", ink:"#241B3D"},
  "KNSFHP 1157.01": {short:"Golf",        c:"#85B135", ink:"#1E2C08"},
  // online classes: no meetings on the calendar, assignments only
  "BUSFIN 4201":    {short:"Financial Data", c:"#E2E2F6", ink:"#2E2A52", line:"#B1A8DE", online:true},
  "BUSFIN 4250":    {short:"Global Finance", c:"#ECE6C8", ink:"#4A4220", line:"#C9BD86", online:true}
};
function courseKey(t){ const m=String(t||"").toUpperCase().match(/\b([A-Z]{3,7})\s*(\d{4}(?:\.\d{1,2})?H?)(?![\d.])/); return m ? m[1]+" "+m[2] : ""; }
function courseInfo(t){ return COURSE_COLORS[courseKey(t)] || null; }
// a colored "BUSFIN 4211 · Corp Fin" tag, or the plain course text for any other class
function courseTag(t){ const k=courseKey(t), i=COURSE_COLORS[k]; return i ? `<span class="ctag" style="--cc:${i.c};--ci:${i.ink};--cl:${i.line||i.c}"${i.online?' title="Online class"':""}>${esc(k+" · "+i.short)}</span>` : esc(t||""); }
// extra class + style for a calendar item of a colored class
function ccCls(x){ return x && x.kind==="class" && courseInfo(x.title) ? " cc" : ""; }
function ccSty(x){ const i = x && x.kind==="class" && courseInfo(x.title); return i ? `--cc:${i.c};--ci:${i.ink};` : ""; }
function kindClass(k){ return k==="meeting" ? "meet" : (["class","hw","gym","call"].includes(k) ? k : "other"); }
const KIND_COL = {class:"rgba(11,114,133,.7)",meet:"rgba(37,99,201,.7)",hw:"rgba(214,4,122,.7)",gym:"rgba(24,121,78,.6)",
                  call:"rgba(106,75,196,.7)",other:"rgba(120,80,150,.35)",free:"rgba(120,80,150,.18)"};
function renderTimeline(){ drawDay(TODAY, "#tl-desk", "#tl-mob", false); }
// draw one day's shape. editable=true (Looking Ahead): bars open the editor, free gaps add an event
function drawDay(iso, deskSel, mobSel, editable){
  const items = scheduleFor(iso);
  const isToday = iso===TODAY;
  const busy = items.filter(i=>i.kind!=="free").sort((a,b)=>mins(a.s)-mins(b.s));
  const free = items.filter(i=>i.kind==="free");
  if(editable) AH_BUSY = busy;
  if(!editable) $("#tl-span").textContent = `06:00 — 23:00 · ${TZ.replace("_"," ")}`;
  const span = TL_END - TL_START;
  const pos = m => ((Math.max(TL_START,Math.min(TL_END,m)) - TL_START) / span) * 100;

  if(!busy.length && !free.length){
    $(deskSel).innerHTML = `<div class="empty">Nothing on the calendar for ${isToday?"today":"this day"}.</div>`;
    $(mobSel).innerHTML = ""; return;
  }
  const clash = new Set(overlapsIn(items).map(x=>x.title+x.s));
  // greedy lane packing so overlapping events are both visible
  const lanes = [];
  busy.forEach(ev=>{
    let li = lanes.findIndex(l => l.every(o => mins(o.e) <= mins(ev.s) || mins(ev.e) <= mins(o.s)));
    if(li<0){ lanes.push([ev]); } else { lanes[li].push(ev); }
  });
  const nm = nowMins();
  const axis = [];
  for(let h=6; h<=23; h+=2) axis.push(`<span style="left:${pos(h*60)}%">${h%12||12}${h<12?"a":"p"}</span>`);

  let html = `<div class="tl-axis">${axis.join("")}</div><div class="tl-track">`;
  html += `<div class="tl-lane">` + free.map(f=>{
    const dur = mins(f.e)-mins(f.s); const big = dur>=60;
    const w = pos(mins(f.e))-pos(mins(f.s));
    // Looking Ahead (editable): empty time stays blank — no "Free" label — but you can still tap it to add an event
    if(editable) return `<div class="tl-free add blank" style="left:${pos(mins(f.s))}%;width:${w}%" data-calfree="${esc(f.s+"|"+f.e)}"
      data-tt="${esc("Add an event · "+t12(f.s)+"–"+t12(f.e))}" tabindex="0" role="button" aria-label="${esc("Add an event between "+t12(f.s)+" and "+t12(f.e))}"></div>`;
    return `<div class="tl-free ${big?"big":""}" style="left:${pos(mins(f.s))}%;width:${w}%"
      data-tt="${esc("Free — "+t12(f.s)+"–"+t12(f.e))}" data-tm="${esc((dur>=60?Math.floor(dur/60)+"h "+(dur%60?dur%60+"m":""):dur+"m").trim())}"
      tabindex="0" role="button">${w>7?esc(big?"FREE "+(dur>=60?Math.floor(dur/60)+"h"+(dur%60?" "+dur%60+"m":""):dur+"m"):"free"):""}</div>`;
  }).join("") + `</div>`;
  lanes.forEach(lane=>{
    html += `<div class="tl-lane">` + lane.map(ev=>{
      const w = pos(mins(ev.e))-pos(mins(ev.s));
      return `<div class="tl-bar k-${kindClass(ev.kind)}${ccCls(ev)} ${ev.src==="ev"?"mine":""} ${clash.has(ev.title+ev.s)?"clash":""}"
        style="${ccSty(ev)}left:${pos(mins(ev.s))}%;width:${Math.max(w,1.1)}%"
        data-tt="${esc(ev.title)}" data-tm="${esc(t12(ev.s)+"–"+t12(ev.e)+(ev.meta?" · "+ev.meta:""))}"
        data-ts="${esc(ev.cal+(ev.rtext?" · "+ev.rtext:"")+(editable?" · tap to edit":""))}"
        ${editable?`data-calocc="${busy.indexOf(ev)}"`:""}
        tabindex="0" role="button">${w>5?esc(ev.title):""}</div>`;
    }).join("") + `</div>`;
  });
  if(isToday && nm>=TL_START && nm<=TL_END) html += `<div class="tl-now" style="left:${pos(nm)}%"></div>`;
  html += `</div>`;
  $(deskSel).innerHTML = html;

  // mobile: the same data as a vertical track
  $(mobSel).innerHTML = items.filter(it=>!(editable && it.kind==="free")).map(it=>{
    const isFree = it.kind==="free";
    const live = isToday && !isFree && mins(it.s)<=nm && nm<mins(it.e);
    const col = (!isFree && ccSty(it)) ? courseInfo(it.title).c : KIND_COL[isFree?"free":kindClass(it.kind)];
    const hook = !editable ? "" : (isFree ? `data-calfree="${esc(it.s+"|"+it.e)}"` : `data-calocc="${busy.indexOf(it)}"`);
    return `<div class="tlm-row ${isFree?"free":""} ${live?"now":""} ${editable?"click":""}" ${hook} ${editable?'tabindex="0" role="button"':""}>
      <div class="t">${esc(t12(it.s))}</div>
      <div class="bar" style="background:${col}"></div>
      <div><div class="ti">${esc(it.title)}${clash.has(it.title+it.s)?` <span class="chip c-warn">overlap</span>`:""}</div>
        <div class="mt">${esc(t12(it.s))}–${esc(t12(it.e))}${it.meta?" · "+esc(it.meta):""}</div></div></div>`;
  }).join("");
}
/* tooltip */
(function(){
  const tip = document.getElementById("tip");
  function show(el){
    const t=el.dataset.tt; if(!t) return;
    tip.innerHTML = `<b>${esc(t)}</b><div class="m">${esc(el.dataset.tm||"")}</div>`
      + (el.dataset.ts?`<div class="m" style="margin-top:4px">${esc(el.dataset.ts)}</div>`:"");
    tip.hidden=false;
    const r=el.getBoundingClientRect();
    const w=Math.min(260,tip.offsetWidth||260);
    tip.style.left = Math.max(8, Math.min(window.innerWidth-w-8, r.left+window.scrollX)) + "px";
    tip.style.top  = (r.top+window.scrollY-tip.offsetHeight-8) + "px";
  }
  function hide(){ tip.hidden=true; }
  document.addEventListener("mouseover", e=>{ const el=e.target.closest("[data-tt]"); if(el) show(el); });
  document.addEventListener("mouseout", e=>{ if(e.target.closest("[data-tt]")) hide(); });
  document.addEventListener("focusin", e=>{ const el=e.target.closest("[data-tt]"); if(el) show(el); });
  document.addEventListener("focusout", hide);
  document.addEventListener("click", e=>{ const el=e.target.closest("[data-tt]"); if(el){ show(el); } else hide(); });
  window.addEventListener("scroll", hide, {passive:true});
})();

/* ============================================================
   assignments
   ============================================================ */
function focusList(){
  const b = assignBuckets();
  const seen = new Set();
  return [...b.overdue, ...b.today, ...b.live.filter(a=>!a.done && a.due>TODAY && worthStartingToday(a))]
    .filter(a=>{ const k=a.name+a.due; if(seen.has(k))return false; seen.add(k); return true; });
}
function arow(a){
  const d = a.due ? dayDiff(TODAY,a.due) : null;
  let tag="", cls="";
  if(isDropped(a)){ tag="dropped"; cls=""; }
  else if(a.done){ tag="done"; cls="c-good"; }
  else if(d===null) tag="no date";
  else if(d<0){ tag="past due"; cls=""; }
  else if(d===0){ tag="today"; cls="c-crit"; }
  else if(d===1){ tag="tomorrow"; cls="c-warn"; }
  else if(d<=5 && a.type==="exam"){ tag=`${d}d`; cls="c-mag"; }
  else tag=`${d}d`;
  return `<div class="row ${a.done||isDropped(a)||(d!==null&&d<0)?"dim":""}">
    <div><div class="name">${esc(a.name)}</div>
      <div class="sub">${courseTag(a.course)}${a.due?` · due ${esc(niceDate(a.due))}`:""}${a.hours?` · ~${esc(a.hours)}h`:""}${a.type?` · ${esc(a.type)}`:""}</div>
      ${a.flag?`<div class="flag">⚑ ${esc(a.flag)}</div>`:""}</div>
    <div class="cks"><span class="chip ${cls}">${esc(tag)}</span>
      ${isDropped(a)?"":`<button class="ck st ${a.started?"on":""}" data-ast="${esc(a.id)}" title="Started" aria-label="Started" aria-pressed="${!!a.started}">✓</button><button class="ck dn ${a.done?"on":""}" data-adn="${esc(a.id)}" title="Done" aria-label="Done" aria-pressed="${!!a.done}">✓</button>`}</div></div>`;
}
let asFilter = "todo", asCourse = "", asEditing = null;
function dueClass(a){
  if(a.done) return "done";
  if(!a.due) return "far";
  const d=dayDiff(TODAY,a.due);
  if(d<0) return "over"; if(d<=2) return "2d"; if(d<=7) return "wk"; return "far";
}
function courseList(){
  const set=new Map();
  (meta.courses||[]).forEach(c=>set.set(c.code,c.office||""));
  if(TODAY>="2026-12-15" && TODAY<="2027-05-15") Object.keys(COURSE_COLORS).forEach(k=>{ if(![...set.keys()].some(c=>courseKey(c)===k)) set.set(k,""); });
  assignments.filter(a=>!isDropped(a)).forEach(a=>{ if(a.course && !set.has(a.course)) set.set(a.course,a.office||""); });
  return [...set.entries()].map(([code,office])=>({code,office}));
}
function asStats(){
  const live=assignments.filter(a=>!isDropped(a));
  const open=live.filter(a=>!a.done);
  const in7=addDays(TODAY,7);
  const nextDue=open.filter(a=>a.due && a.due>=TODAY).map(a=>a.due).sort()[0];
  return { total:live.length, notStarted:open.filter(a=>!a.started).length, started:open.filter(a=>a.started).length,
    done:live.filter(a=>a.done).length, pct: live.length? live.filter(a=>a.done).length/live.length : 0,
    overdue:open.filter(a=>a.due && a.due<TODAY).length, today:open.filter(a=>a.due===TODAY).length,
    week:open.filter(a=>a.due && a.due>TODAY && a.due<=in7).length, nextDue };
}
function renderAssignments(){
  const st=asStats();
  $("#c-assign").textContent = assignments.length ? (st.today + assignments.filter(a=>!isDropped(a)&&!a.done&&a.due===addDays(TODAY,1)).length)||"" : "";
  $("#as-today").textContent = `Today ${niceDate(TODAY)}`;
  const tile=(k,v,cls="",f="")=>`<div>${f?`<button data-asf="${f}">`:""}<div class="k">${k}</div><div class="v ${cls}">${v}</div>${f?`</button>`:""}</div>`;
  $("#as-stats").innerHTML = [
    tile("Total",st.total,"","all"), tile("Not started",st.notStarted), tile("Started",st.started,"blue"),
    tile("Done",st.done,"good","done"), tile("% complete",Math.round(st.pct*100)+"%","good"),
    tile("Overdue",st.overdue,st.overdue?"crit":"","overdue"), tile("Due today",st.today,st.today?"warn":""),
    tile("Next 7 days",st.week), `<div><div class="k">Next due</div><div class="v sm">${st.nextDue?esc(niceDate(st.nextDue)):"—"}</div></div>`
  ].join("");
  $("#as-bar").style.width=(st.pct*100).toFixed(1)+"%";
  // filters
  const F=[["todo","To do"],["overdue",`Overdue${st.overdue?` (${st.overdue})`:""}`],["done","Done"],["all","All"],["dropped","Dropped"]];
  $("#as-filter").innerHTML = F.map(([k,l])=>`<button class="chip ${asFilter===k?"c-mag":""}" data-asf="${k}">${esc(l)}</button>`).join("");
  const cl=courseList();
  const sel=$("#as-course"); const prev=asCourse;
  sel.innerHTML = `<option value="">All classes</option>`+cl.map(c=>`<option value="${esc(c.code)}">${esc(c.code)}</option>`).join("");
  sel.value=prev;
  // rows
  let rows=assignments.slice();
  if(asFilter==="dropped") rows=rows.filter(isDropped); else rows=rows.filter(a=>!isDropped(a));
  if(asFilter==="todo") rows=rows.filter(a=>!a.done && (!a.due || a.due>=TODAY));
  if(asFilter==="overdue") rows=rows.filter(a=>!a.done && a.due && a.due<TODAY);
  if(asFilter==="done") rows=rows.filter(a=>a.done);
  if(asCourse) rows=rows.filter(a=>a.course===asCourse);
  rows.sort((x,y)=> asFilter==="done" ? (y.due||"").localeCompare(x.due||"") : (x.due||"9999").localeCompare(y.due||"9999"));
  // group into Sunday–Saturday weeks ("Week of Nov 1 – Nov 7"), same weeks as Needs attention
  const thisSun = weekRange(0)[0];
  let curWeek = null;
  const weekHead = a=>{
    const wk = a.due ? addDays(a.due, -weekdayIdx(a.due)) : "none";
    if(wk===curWeek) return "";
    curWeek = wk;
    const grp = rows.filter(x=> wk==="none" ? !x.due : (x.due && addDays(x.due,-weekdayIdx(x.due))===wk));
    const done = grp.filter(x=>x.done).length;
    if(wk==="none") return `<tr class="wk"><td colspan="7"><span class="wt">No due date</span><span class="wc">${grp.length}</span></td></tr>`;
    const off = dayDiff(thisSun, wk)/7;
    const tag = off===0?"This week":off===1?"Next week":off===-1?"Last week":"";
    return `<tr class="wk ${off===0?"cur":""}"><td colspan="7"><span class="wt">Week of ${esc(niceDate(wk))} – ${esc(niceDate(addDays(wk,6)))}</span>${tag?`<span class="wtag">${tag}</span>`:""}<span class="wc">${grp.length} assignment${grp.length===1?"":"s"}${done&&asFilter!=="done"?` · ${done} done`:""}</span></td></tr>`;
  };
  const body = rows.map(a=>{
    const head = weekHead(a);
    const dc=isDropped(a)?"drop":dueClass(a);
    const d=a.due?dayDiff(TODAY,a.due):null;
    const dl = isDropped(a)?"Dropped" : a.done?"Done" : d===null?"—" : d<0?`${-d}d overdue` : d===0?"Today" : d===1?"1 day" : `${d} days`;
    const lock=isDropped(a)?"disabled":"";
    return head + `<tr class="ln r-${dc}">
      <td><div class="nm">${esc(a.name)}</div>${a.details?`<div class="det">${esc(a.details)}</div>`:""}</td>
      <td style="white-space:nowrap">${courseTag(a.course)}</td>
      <td style="white-space:nowrap">${a.due?esc(niceDate(a.due)):"—"}</td>
      <td><span class="dl ${dc==="2d"?"d2":dc}">${esc(dl)}</span></td>
      <td class="c" data-l="Started"><button class="ck st ${a.started?"on":""}" data-ast="${esc(a.id)}" ${lock} aria-label="Started" aria-pressed="${!!a.started}">✓</button></td>
      <td class="c" data-l="Done"><button class="ck dn ${a.done?"on":""}" data-adn="${esc(a.id)}" ${lock} aria-label="Done" aria-pressed="${!!a.done}">✓</button></td>
      <td><button class="ed" data-aed="${esc(a.id)}">Edit</button></td></tr>`;
  }).join("");
  $("#as-table").innerHTML = assignments.length ? `<table class="at"><thead><tr><th>Assignment name</th><th>Class</th><th>Due date</th><th>Days left</th><th class="c">Started</th><th class="c">Done</th><th></th></tr></thead>
    <tbody>${body || `<tr><td colspan="7"><div class="empty">Nothing in this view.</div></td></tr>`}</tbody></table>`
    : `<div class="empty">No assignments yet. Use “+ Add assignment”.</div>`;
  $("#as-foot").textContent = `${rows.length} shown · counts exclude dropped classes${(meta.inactiveCourses||[]).length?" ("+(meta.inactiveCourses||[]).join(", ")+")":""} · past-due items stay off your to-do list but count as overdue here`;
}
function openAsForm(a){
  asEditing = a ? a.id : null;
  const cl=courseList();
  $("#af-course").innerHTML = cl.map(c=>`<option value="${esc(c.code)}">${esc(c.code)}</option>`).join("") + `<option value="__new">+ New class…</option>`;
  $("#as-form-title").textContent = a ? "Edit assignment" : "New assignment";
  $("#af-course").value = a ? a.course : (asCourse || (cl[0]&&cl[0].code) || "__new");
  $("#af-name").value = a ? a.name : ""; $("#af-due").value = a ? (a.due||"") : "";
  $("#af-type").value = a ? (a.type||"homework") : "homework";
  $("#af-hours").value = a && a.hours!=null ? a.hours : ""; $("#af-details").value = a ? (a.details||"") : "";
  $("#af-newcourse-wrap").hidden = $("#af-course").value!=="__new"; $("#af-newcourse").value="";
  $("#af-delete").hidden = !a; $("#af-note").textContent="";
  $("#as-form").hidden=false; $("#af-name").focus();
}
// Needs attention = what's still open THIS week (Sunday–Saturday), straight from the Assignments
// tab, then a look ahead at next week. Done items leave the list; an unfinished one whose due date
// has passed drops off too (Mike's past-due rule). Resets every Sunday.
function weekRange(offset=0){ const sun=addDays(TODAY,-weekdayIdx(TODAY)+7*offset); return [sun, addDays(sun,6)]; }
function renderTodayWork(){
  const el = $("#today-work");
  const [sun,sat] = weekRange(0), [nsun,nsat] = weekRange(1);
  const live = assignments.filter(a=>!isDropped(a) && a.due);
  const wk = live.filter(a=>a.due>=sun && a.due<=sat);
  const open = wk.filter(a=>!a.done && a.due>=TODAY).sort((x,y)=>x.due.localeCompare(y.due) || (x.course||"").localeCompare(y.course||""));
  const next = live.filter(a=>!a.done && a.due>=nsun && a.due<=nsat).sort((x,y)=>x.due.localeCompare(y.due) || (x.course||"").localeCompare(y.course||""));
  const done = wk.filter(a=>a.done).length;
  $("#tw-range").textContent = wk.length ? `${niceDate(sun)} – ${niceDate(sat)} · ${done} of ${wk.length} done` : `${niceDate(sun)} – ${niceDate(sat)}`;
  if(!assignments.length){ el.innerHTML = `<div class="empty">No assignments yet — add them on the Assignments tab.</div>`; return; }
  let html = open.length ? open.map(arow).join("") : `<div class="empty">Everything due this week is done.</div>`;
  const NEXT_MAX = open.length ? 4 : 8;   // show more of next week when this week is clear
  if(next.length){
    html += `<div class="lbl tw-next">Next week · ${esc(niceDate(nsun))} – ${esc(niceDate(nsat))}</div>`
         + next.slice(0,NEXT_MAX).map(arow).join("")
         + (next.length>NEXT_MAX?`<div class="lbl" style="padding-top:6px">+ ${next.length-NEXT_MAX} more next week on the Assignments tab</div>`:"");
  }
  el.innerHTML = html;
}
function renderReminders(){
  // Mike's rule (2026-10-29): Reminders shows ONLY what he adds himself — inbox items of type
  // "reminder" that are not done. Nothing automatic (no registrar dates, no assignments).
  // Mike's rule (2026-11-03): EVERYTHING he adds on the Inbox tab or here counts, whatever its
  // type (task, reminder, note, article, person, idea), once it is within the week
  const all = inbox.filter(i=>!i.done)
    .sort((a,b)=> (a.date||"9999").localeCompare(b.date||"9999") || (a.added||"").localeCompare(b.added||""));
  // Mike's rule (2026-11-03): Today shows reminders due within the next 7 days. Missed ones and
  // undated ones stay visible; anything further out waits on the Inbox tab until it's a week away.
  const horizon = addDays(TODAY, 7);
  const mine = all.filter(i=>!i.date || i.date<=horizon);
  const later = all.filter(i=>i.date && i.date>horizon);
  const html = mine.map(i=>{
    let chip="", cls="";
    if(i.date){ const d=dayDiff(TODAY,i.date);
      chip = d<0?`${-d}d ago`:d===0?"today":d===1?"tomorrow":`${d}d`;
      cls = d<=0?"c-crit":d===1?"c-warn":""; }
    const kind = (i.kind && i.kind!=="reminder" ? ` · ${esc(i.kind)}` : "") + (i.repeat&&REPEAT_LABEL[i.repeat] ? ` · ↻ ${REPEAT_LABEL[i.repeat]}` : "");
    return `<div class="row"><div><div class="name">${esc(i.text)}</div><div class="sub">${i.date?esc(niceDate(i.date)):"no date"}${kind}</div></div>
      <div style="display:flex;gap:6px;align-items:center">${chip?`<span class="chip ${cls}">${esc(chip)}</span>`:""}
      <button class="remdone" data-done="${esc(i.id)}" aria-label="Mark done" title="Mark done">✓</button></div></div>`;
  }).join("");
  const more = later.length ? `<div class="lbl" style="margin-top:8px">+ ${later.length} later · next ${esc(niceDate(later[0].date))} · shows here a week before</div>` : "";
  $("#today-rem").innerHTML = (html || `<div class="empty">${later.length?"Nothing in the next 7 days.":"No reminders. Add one below — only what you add appears here."}</div>`) + more;
}

/* ============================================================
   your alerts — Google Alerts RSS, read by the 7:17 AM run
   ============================================================ */
function alertHost(u){ try{ return new URL(u).hostname.replace(/^www\./,""); }catch(e){ return ""; } }
/* The 6 on the card: mostly finance (one per topic, newest first), plus up to 2 from your other topics
   (Congo, Black Families...), so one busy feed can't fill the card. "Show all" lists everything by date. */
const NONFIN_TOPIC = /congo|\bdrc\b|black famil/i;
function mixAlerts(list, n){
  const fin = list.filter(a=>!NONFIN_TOPIC.test(a.topic||"")), oth = list.filter(a=>NONFIN_TOPIC.test(a.topic||""));
  const roundRobin = (arr, k) => {
    const byTopic = new Map(); arr.forEach(a=>{ const t=(a.topic||"").toLowerCase(); if(!byTopic.has(t)) byTopic.set(t,[]); byTopic.get(t).push(a); });
    const queues = [...byTopic.values()], out = [];
    while(out.length<k && queues.some(q=>q.length)) for(const q of queues){ if(out.length>=k) break; if(q.length) out.push(q.shift()); }
    return out;
  };
  let nOth = Math.min(2, oth.length), nFin = Math.min(n - nOth, fin.length);
  nOth = Math.min(oth.length, n - nFin);
  return [...roundRobin(fin, nFin), ...roundRobin(oth, nOth)];
}
function renderAlerts(){
  const el=$("#alerts-list"); if(!el) return;
  const cutoff = addDays(TODAY, alertsAll ? -14 : -3);
  const recent = alerts.filter(a=>!a.hidden && (a.published||a.firstSeen||"").slice(0,10) >= cutoff)
    .sort((a,b)=> (b.published||b.firstSeen||"").slice(0,10).localeCompare((a.published||a.firstSeen||"").slice(0,10)) || (b.pick?1:0)-(a.pick?1:0) || (b.published||"").localeCompare(a.published||""));
  const show = alertsAll ? recent : mixAlerts(recent, 6);
  if(!alertFeeds.length && !alerts.length){
    el.innerHTML = `<div class="empty">No alerts yet. Open “Manage alerts” and add a Google Alerts RSS link.</div>`;
  } else if(!show.length){
    el.innerHTML = `<div class="empty">No new alert hits in the last ${alertsAll?14:3} days. Your feeds are checked every morning at 6:00.</div>`;
  } else {
    el.innerHTML = show.map(a=>{
      const when = a.published ? niceDate(a.published.slice(0,10)) : "";
      return `<div class="al-row ${a.pick?"pick":""}"><div style="min-width:0">
        <a class="t" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a>
        <div class="m">${esc(a.source||alertHost(a.url))}${when?` · ${esc(when)}`:""}</div>
        ${a.why?`<div class="w"><b>Why it matters:</b> ${esc(a.why)}</div>`:(a.snippet?`<div class="w">${esc(clip(a.snippet,220))}</div>`:"")}
      </div><span class="al-topic">${esc(a.topic||"alert")}</span></div>`;
    }).join("");
  }
  const more=$("#alerts-more");
  const total = alerts.filter(a=>!a.hidden && (a.published||a.firstSeen||"").slice(0,10) >= addDays(TODAY,-14)).length;
  more.hidden = !(alertsAll || total > show.length || (!alertsOldLoaded && alerts.length));
  more.textContent = alertsAll ? "Show fewer" : (alertsOldLoaded ? `Show all (${total}, last 2 weeks)` : "Show all (last 2 weeks)");
  const last = alerts.map(a=>a.firstSeen||"").sort().pop();
  $("#alerts-as").textContent = alertFeeds.length ? `${alertFeeds.length} feed${alertFeeds.length>1?"s":""}${last?` · checked ${niceDate(last)}`:""}` : "";
  $("#alerts-feeds").innerHTML = alertFeeds.map((f,i)=>`<div class="al-feed"><span class="al-topic">${esc(f.topic||"alert")}</span><span class="u">${esc(f.url)}</span><button class="ed" type="button" data-alrm="${i}">Remove</button></div>`).join("")
    || `<div class="lbl" style="padding:6px 0">No feeds yet.</div>`;
}

/* ============================================================
   markets
   ============================================================ */
/* ============================================================
   biography habit — one person a week, advance the Monday after a check
   ============================================================ */
function mondayOf(iso){ return addDays(iso, -((weekdayIdx(iso)+6)%7)); }
function bioPerson(w){ return BIO_PEOPLE.find(p=>p[0]===w); }
function bioChapter(w){ return BIO_CHAPTERS.find(c=>w>=c[3] && w<=c[4]); }
function bioState(){
  const doneWeeks = Object.keys(bioDone).map(Number).filter(w=>bioDone[w]);
  let next = 1; while(next<=52 && bioDone[next]) next++;
  const thisMon = mondayOf(TODAY);
  const doneThisWeek = doneWeeks.filter(w=>mondayOf(bioDone[w])===thisMon).sort((a,b)=>b-a)[0];
  if(doneThisWeek) return {week:doneThisWeek, done:true, next: next<=52?next:null, count:doneWeeks.length};
  if(next>52) return {week:null, done:true, next:null, count:doneWeeks.length};
  return {week:next, done:false, next:null, count:doneWeeks.length};
}
const BIO_FOCUS = ["Reflect and capture lessons","Early life, family, education and influences","Early life, family, education and influences",
  "Major decisions, obstacles, accomplishments and failures","Major decisions, obstacles, accomplishments and failures",
  "Beliefs, philosophy and approach to life","Later years, legacy and criticisms"];
function renderBioToday(){
  const el=$("#bio-today");
  if(!bioLoaded){ el.innerHTML=`<div class="empty">Your biography journey loads with your data.</div>`; $("#bio-week").textContent=""; return; }
  const st=bioState();
  if(!st.week){ el.innerHTML=`<div class="empty">All 52 lives complete. That's a year of borrowed experience.</div>`; $("#bio-week").textContent="52 of 52"; return; }
  const [w,name,role,years,explore,prof]=bioPerson(st.week);
  const ch=bioChapter(w);
  const nxt = st.next ? bioPerson(st.next) : null;
  $("#bio-week").textContent=`Week ${w} of 52 · ${st.count} done`;
  el.innerHTML=`<div class="bio">
    <div>
      <div class="lbl" style="color:var(--gold)">${ch?`Part ${ch[0]} · ${esc(ch[1])}`:""}</div>
      <div class="who" style="margin-top:6px">${esc(name)}</div>
      <div class="role">${esc(role)}</div>
      <div class="yrs">${esc(years)}</div>
      <div class="explore">Explore: ${esc(explore)}</div>
      <p class="prof">${esc(prof)}</p>
    </div>
    <div class="side">
      <div class="focus"><b>Today's 30 minutes</b><p>${esc(BIO_FOCUS[weekdayIdx(TODAY)])}</p></div>
      <div class="focus"><b>When you finish, answer</b><ol><li>What do I admire about this person?</li><li>What decision or belief would I question?</li><li>What lesson can I apply to my own life?</li></ol></div>
      <button class="biocheck ${st.done?"done":""}" data-bio="${w}" aria-pressed="${st.done}">
        <span class="box">${st.done?"✓":""}</span>${st.done?`Finished ${esc(name)}`:`Mark ${esc(name)} as finished`}</button>
      <div class="next">${st.done?(nxt?`Next up Monday: ${esc(nxt[1])}`:"That was the last one."):`Stays here until you check it off.`}</div>
    </div></div>`;
}
function renderHabits(){
  if(!$("#habit-list")) return;
  const st=bioState(); const count=Object.values(bioDone).filter(Boolean).length;
  $("#habit-count").textContent=`${count} of 52 finished`;
  $("#habit-bar").style.width=(count/52*100).toFixed(1)+"%";
  const cur=st.week;
  $("#habit-list").innerHTML = BIO_CHAPTERS.map(([n,title,q,a,b])=>{
    const rows=BIO_PEOPLE.filter(p=>p[0]>=a&&p[0]<=b).map(([w,name,role,years,explore,prof])=>{
      const done=!!bioDone[w];
      // you can check the current person, or uncheck the one finished most recently
      const lastDone=Math.max(0,...Object.keys(bioDone).filter(k=>bioDone[k]).map(Number));
      const canToggle = (!done && w===cur && !st.done) || (done && w===lastDone);
      return `<div class="hrow ${w===cur?"cur":""} ${done?"done":""}">
        <button class="hchk ${done?"on":""}" data-bio="${w}" ${canToggle?"":"disabled"} aria-label="${done?"Uncheck":"Check off"} ${esc(name)}">${done?"✓":""}</button>
        <span class="wk">W${String(w).padStart(2,"0")}</span>
        <div><div class="nm">${esc(name)}</div><div class="ex">${esc(explore)}</div></div>
        <span class="when">${done?"Done "+esc(niceDate(bioDone[w])):(w===cur?"This week":"")}</span>
        <details><summary>▸ Profile</summary><p><b style="color:var(--ink)">${esc(role)}</b> · ${esc(years)}</p><p>${esc(prof)}</p></details>
      </div>`;}).join("");
    return `<div class="card pad sec hchap"><div class="cardhead"><h2>Part ${n} · ${esc(title)}</h2><span class="rule"></span><span class="lbl">Weeks ${a}–${b}</span></div>
      <div class="q">${esc(q)}</div>${rows}</div>`;
  }).join("");
}
function renderBooks(){
  if(!$("#book-list")) return;
  const list=[...books].sort((a,b)=>(b.finished||b.added||"").localeCompare(a.finished||a.added||""));
  $("#c-books").textContent = books.length||"";
  $("#book-count").textContent = books.length ? `${books.length} book${books.length===1?"":"s"}` : "";
  $("#book-list").innerHTML = list.length ? list.map(b=>`<div class="brow"><div>
      <div class="t">${esc(b.title)}</div>${b.author?`<div class="a">${esc(b.author)}</div>`:""}${b.note?`<div class="n">${esc(b.note)}</div>`:""}</div>
      <div><div class="d">${b.finished?esc(niceDate(b.finished)+" "+b.finished.slice(0,4)):""}</div><button class="x" data-delbook="${esc(b.id)}">Remove</button></div></div>`).join("")
    : `<div class="empty">No books yet. Add the first one above — only what you add appears here.</div>`;
}
function renderEquities(){
  const el = $("#eq");
  if(!equities || !Array.isArray(equities.rows) || !equities.rows.length){
    el.className="empty"; el.textContent="No equity snapshot saved yet. The Morning Brief writes this each day.";
    $("#eq-as").textContent=""; return;
  }
  el.className="eq";
  const num = (x,d=2) => x==null ? "—" : Number(x).toLocaleString("en-US",{minimumFractionDigits:d, maximumFractionDigits:d});
  const sgn = x => x==null ? "" : (x>0?"+":x<0?"−":"");
  const abs = x => x==null ? null : Math.abs(x);
  el.innerHTML = equities.rows.map(r=>{
    const yc = r.ytdPct>0?"pos":r.ytdPct<0?"neg":"";
    const dc = r.d1Pct>0?"pos":r.d1Pct<0?"neg":"";
    return `<div><div class="k">${esc(r.k)}</div>
      <div class="v">${esc(num(r.v))}</div>
      <div class="ytd ${yc}">${r.ytdPct==null?"—":`${sgn(r.ytdPct)}${num(abs(r.ytdPct),1)}% YTD`}</div>
      <div class="s">${r.ytdPts==null?"":`${sgn(r.ytdPts)}${esc(num(abs(r.ytdPts)))} pts since Dec 31`}</div>
      ${r.d1Pct==null?"":`<div class="s d ${dc}">Day ${sgn(r.d1Pct)}${num(abs(r.d1Pct),1)}% (${sgn(r.d1Pts)}${esc(num(abs(r.d1Pts)))})</div>`}
      ${mktLink(r.k)?`<a class="mlink" href="${mktLink(r.k)[1]}" target="_blank" rel="noopener">Yahoo ↗</a>`:""}</div>`;
  }).join("");
  $("#eq-as").textContent = equities.asOf ? `Close ${niceDate(equities.asOf)}` : "";
}
// where to check each number live: Yahoo Finance quote pages; the 2-year (not on Yahoo) goes to
// the Treasury curve and credit spreads (not on Yahoo) go to FRED
const MKT_LINKS = [
  [/sofr/i, ["NY Fed","https://www.newyorkfed.org/markets/reference-rates/sofr"]],
  [/^ig\b|investment/i, ["FRED","https://fred.stlouisfed.org/series/BAMLC0A0CM"]],
  [/10\s*y/i, ["Yahoo","https://finance.yahoo.com/quote/%5ETNX/"]],
  [/30\s*y/i, ["Yahoo","https://finance.yahoo.com/quote/%5ETYX/"]],
  [/5\s*y/i, ["Yahoo","https://finance.yahoo.com/quote/%5EFVX/"]],
  [/2\s*y/i, ["Treasury","https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value_month="+TODAY.slice(0,7).replace("-","")]],
  [/brent/i, ["Yahoo","https://finance.yahoo.com/quote/BZ%3DF/"]],
  [/wti|crude/i, ["Yahoo","https://finance.yahoo.com/quote/CL%3DF/"]],
  [/ccc/i, ["FRED","https://fred.stlouisfed.org/series/BAMLH0A3HYC"]],
  [/hy|high.?yield/i, ["FRED","https://fred.stlouisfed.org/series/BAMLH0A0HYM2"]],
  [/fed funds/i, ["Fed","https://www.federalreserve.gov/monetarypolicy/openmarket.htm"]],
  [/s&p/i, ["Yahoo","https://finance.yahoo.com/quote/%5EGSPC/"]],
  [/nasdaq/i, ["Yahoo","https://finance.yahoo.com/quote/%5EIXIC/"]],
  [/dow/i, ["Yahoo","https://finance.yahoo.com/quote/%5EDJI/"]]
];
function mktLink(k){ const m = MKT_LINKS.find(([re])=>re.test(k||"")); return m ? m[1] : null; }
function renderMarkets(){
  const el=$("#mkt");
  if(!markets || !Array.isArray(markets.rows) || !markets.rows.length){
    el.className="empty"; el.textContent="No market snapshot saved yet. The Morning Brief writes this.";
    $("#mkt-as").textContent=""; return;
  }
  el.className="mkt";
  // display order and plain-English names; the database keeps its short keys
  const ORDER = ["S&P 500","UST 10Y","HY OAS","CCC OAS","Fed funds","SOFR","IG OAS"];
  const NAMES = {
    "UST 10Y":["10-Year Treasury","U.S. 10-year Treasury yield"],
    "HY OAS":["High-Yield Spread (HY)","ICE BofA US High Yield Index, option-adjusted spread over Treasuries"],
    "CCC OAS":["CCC & Lower Spread (CCC)","ICE BofA CCC & Lower US High Yield Index, option-adjusted spread"],
    "IG OAS":["Investment-Grade Spread (IG)","ICE BofA US Corporate Index, option-adjusted spread over Treasuries"],
    "Fed funds":["Fed Funds Target","Federal Reserve policy rate range"],
    "SOFR":["SOFR","Secured Overnight Financing Rate, the base rate for floating-rate loans"]
  };
  const rows = [...markets.rows];
  const sp = equities && Array.isArray(equities.rows) ? equities.rows.find(r=>r.k==="S&P 500") : null;
  if(sp) rows.push({k:"S&P 500", sp});
  rows.sort((x,y)=>{ const a=ORDER.indexOf(x.k), b=ORDER.indexOf(y.k); return (a<0?99:a)-(b<0?99:b); });
  el.dataset.n = rows.length;
  el.innerHTML = rows.map(r=>{
    const L = mktLink(r.k);
    const link = L?`<a class="mlink" href="${L[1]}" target="_blank" rel="noopener">${L[0]} ↗</a>`:"";
    if(r.sp){
      const y=r.sp.ytdPct, d=r.sp.d1Pct;
      const f = (x,n)=>Math.abs(x).toLocaleString("en-US",{minimumFractionDigits:n,maximumFractionDigits:n});
      return `<div title="S&P 500 close ${esc(equities.asOf||"")}"><div class="k">S&amp;P 500</div>
        <div class="v">${esc(Number(r.sp.v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}))}</div>
        <div class="c ${y>0?"down":y<0?"up":"flat"}">${y==null?"":`${y>0?"▲ +":y<0?"▼ −":""}${f(y,1)}% YTD`}</div>
        ${d==null?"":`<div class="fn">Day ${d>0?"+":d<0?"−":""}${f(d,2)}% · since Dec 31: ${r.sp.ytdPts>0?"+":"−"}${f(r.sp.ytdPts,0)} pts</div>`}
        ${link}</div>`;
    }
    const dir = r.chg==null?"flat":(r.chg>0?"up":r.chg<0?"down":"flat");
    const arrow = r.chg==null?"":(r.chg>0?"▲":r.chg<0?"▼":"—");
    const sign = r.chg>0?"+":"";
    const nm = NAMES[r.k];
    return `<div title="${esc(r.note||"")}"><div class="k">${esc(nm?nm[0]:r.k)}</div><div class="v">${esc(r.v)}</div>
      <div class="c ${dir}">${r.chg==null?esc(r.note||""):`${arrow} ${sign}${r.chg} ${esc(r.unit||"bp")}`}</div>
      ${nm?`<div class="fn">${esc(nm[1])}</div>`:""}
      ${link}</div>`;
  }).join("");
  // keep the header short; the full sourcing note stays on hover
  const asOf = String(markets.asOf||"");
  const short = asOf.split(/\.\s/)[0].replace(/\.$/,"");
  // header shows the day the 6 AM job refreshed the card; each number's own data date stays in its hover note
  const upd = markets.updated ? new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date(markets.updated)) : "";
  $("#mkt-as").textContent = upd===TODAY ? `Updated today · ${niceDate(TODAY)}` : upd ? `Updated ${niceDate(upd)}` : (asOf ? `As of ${clip(short,48)}` : "");
  $("#mkt-as").title = [asOf, markets.source].filter(Boolean).join(" — ");
}

/* ============================================================
   daily stoic
   ============================================================ */
function stoicHTML(q, stale){
  return `<q>${esc(q.quote)}</q>
    <div class="by">— ${esc(q.author)}${q.source?` · ${esc(q.source)}`:""}</div>
    <div class="th">Theme → ${esc(q.theme)}</div>
    ${stale?`<div class="stale">carried over from ${esc(niceDate(q.date))} — no quote written for today yet</div>`:""}`;
}
function renderStoic(){
  const el=$("#stoic"), big=$("#stoic-big");
  if(!quotes.length && !(fileBrief && fileBrief.quote)){
    const m=`<div class="by">No quote yet. The 7:30 brief writes one each morning.</div>`;
    el.innerHTML=m; big.innerHTML=m; return;
  }
  let today = quotes.find(q=>q.date===TODAY);
  if(!today && fileBrief && fileBrief.quote && fileBrief.quote.date===TODAY) today = fileBrief.quote;
  const q = today || quotes[0];
  el.innerHTML = stoicHTML(q,!today); big.innerHTML = stoicHTML(q,!today);
}
function renderThemes(){
  $("#theme-count").textContent = `${quotes.length} ${quotes.length===1?"day":"days"}`;
  const freq = new Map(); quotes.forEach(q=>freq.set(q.theme,(freq.get(q.theme)||0)+1));
  $("#theme-freq").innerHTML = quotes.length
    ? [...freq.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
        .map(([t,n])=>`<span class="fchip">${esc(t)}${n>1?` <b>×${n}</b>`:""}</span>`).join("")
    : `<div class="empty">Nothing yet.</div>`;
  const authors=[...new Set(quotes.map(q=>q.author))].sort();
  $("#author-filter").innerHTML = authors.length
    ? `<span class="fl">Author</span>` + authors.map(a=>`<span class="fchip ${activeAuthor===a?"on":""}" data-author="${esc(a)}" role="button" tabindex="0">${esc(a)}</span>`).join("")
      + (activeAuthor?`<span class="fchip" data-author="" role="button" tabindex="0">clear</span>`:"") : "";
  const list = activeAuthor ? quotes.filter(q=>q.author===activeAuthor) : quotes;
  $("#theme-archive").innerHTML = list.length ? list.map(q=>`<div class="themerow">
      <div class="d">${esc(niceDate(q.date))}</div>
      <div><q>${esc(q.quote)}</q><div class="by">— ${esc(q.author)}${q.source?` · ${esc(q.source)}`:""}</div>
      <div class="th" style="margin-top:5px">Theme → ${esc(q.theme)}</div></div></div>`).join("")
    : `<div class="empty">No quotes from this author yet.</div>`;
}

/* ============================================================
   plan + morning intelligence
   ============================================================ */
function renderPlan(){
  const el=$("#plan");
  if(!el) return; // Assistant's plan card removed from Today (Nov 13)
  if(brief && Array.isArray(brief.plan) && brief.plan.length){
    const stale = brief.date !== TODAY;
    el.innerHTML = `<ol>${brief.plan.map((p,i)=>`<li><span class="n">${i+1}</span>
      <span><span class="w">${esc(p.what)}</span>${p.why?`<span class="y">${esc(p.why)}</span>`:""}</span></li>`).join("")}</ol>
      ${stale?`<div class="src">Written ${esc(niceDate(brief.date))} — no plan for today yet</div>`:""}`;
  } else {
    el.innerHTML = `<div class="empty">No plan written yet. The 7:30 AM brief writes this each morning.</div>`;
  }
}
// the Today brief has fixed slots: Rates, Torsten Slok, Morning Brew, plus Credit when it earns a place
const SLOTS = {rates:"Rates", slok:"Torsten Slok", brew:"Morning Brew", credit:"Credit"};
const SLOT_ORDER = ["rates","slok","brew","credit"];
function briefCard(s){
  let fact = (s.facts&&s.facts[0]) || s.summary || "";
  const src0 = (s.sources&&s.sources[0]&&s.sources[0].name)||"";
  let head = String(s.headline||"").replace(/\s*\|\s*The Daily Spark.*$/i,"");
  if (/^latest issue$/i.test(head) && fact) { head = fact.replace(/^[A-Z][a-z]{2} \d{1,2}(st|nd|rd|th)?,? \d{4}\s*[-\u2013\u2014]\s*/,""); fact = ""; }
  if (fact && s.feed && (fact === src0+" · "+s.feed || fact.endsWith(" · "+s.feed))) fact = ""; // old headline-only stories
  const conn = (s.connections&&s.connections[0]) || "";
  const badge = s.slot && SLOTS[s.slot] ? `<span class="slot s-${esc(s.slot)}">${esc(SLOTS[s.slot])}</span>` : `<span class="chip c-mag">${esc(storyCat(s))}</span>`;
  return `<div class="card bc">
    <div>${badge}
      <span class="lbl" style="margin-left:6px">${esc(niceDate(s.date))}</span></div>
    <h3>${esc(head)}</h3>
    ${fact?`<div class="seg"><b>Summary</b>${esc(clip(fact,260))}</div>`:""}
    ${conn?`<div class="seg"><b>Why it matters</b>${esc(clip(conn,160))}</div>`:""}
    ${readMore(s)}
    <details><summary class="open">Open full story</summary><div style="margin-top:10px">${storyHTML(s,true)}</div></details>
  </div>`;
}
/* Backup copy of the brief: the 6 AM job also saves it to brief.json in the GitHub repo.
   When the database is behind (e.g. out of its free daily quota), Today shows that file instead. */
function loadFileBrief(){
  fetch("https://raw.githubusercontent.com/mikkey97/aura/main/brief.json?t="+Date.now(), {cache:"no-store"})
    .then(r=>r.ok?r.json():null).then(j=>{
      if(!j || !j.date) return;
      fileBrief = j; window.AuraFileBrief = j;
      renderBrief(); renderStoic();
      try{ window.dispatchEvent(new Event("aura-filebrief")); }catch(_){}
    }).catch(()=>{});
}
function renderBrief(){
  const el=$("#brief-cards");
  const useFile = !!(fileBrief && fileBrief.date===TODAY && Array.isArray(fileBrief.stories) && fileBrief.stories.length && (!brief || brief.date!==TODAY));
  if(!brief && !useFile){ el.innerHTML=`<div class="empty">No Morning Brief saved yet.</div>`; $("#brief-as").textContent=""; return; }
  const ids = useFile ? [] : (Array.isArray(brief.storyIds)?brief.storyIds:[]);
  const picked = (useFile ? fileBrief.stories.slice() : ids.map(id=>stories.find(s=>s.id===id)).filter(Boolean))
    .sort((a,b)=>{ const ia=SLOT_ORDER.indexOf(a.slot), ib=SLOT_ORDER.indexOf(b.slot); return (ia<0?9:ia)-(ib<0?9:ib); });
  el.dataset.n = String(picked.length);
  $("#brief-as").textContent = `${useFile?fileBrief.date:brief.date} · ${picked.length} ${picked.length===1?"story":"stories"}${useFile?" · backup copy":""}`;
  el.innerHTML = (!useFile && brief.lede?`<div class="card pad" style="grid-column:1/-1"><div class="lbl">Lede</div>
      <p style="font-size:14.5px;line-height:1.55;margin-top:7px;max-width:78ch">${esc(brief.lede)}</p></div>`:"")
    + (picked.length ? picked.map(briefCard).join("") : `<div class="empty">Brief saved with no stories attached.</div>`);
}

/* ============================================================
   stories
   ============================================================ */
// the article to read: first cited source that is reporting, not a data table
const DATA_HOSTS = /(fred\.stlouisfed\.org|home\.treasury\.gov|ycharts\.com|tradingeconomics\.com)/i;
function readMore(s){
  const withUrl = (s.sources||[]).filter(x=>x && x.url && /^https?:\/\//i.test(x.url));
  if(!withUrl.length) return "";
  const main = withUrl.find(x=>!DATA_HOSTS.test(x.url)) || withUrl[0];
  const more = withUrl.length - 1;
  return `<div class="readmore"><a href="${esc(main.url)}" target="_blank" rel="noopener">Read the full article → ${esc(main.name)}</a>${more>0?`<span>+${more} more source${more===1?"":"s"} below</span>`:""}</div>`;
}
function storyHTML(s, bare){
  const tags = (s.tags||[]).map(t=>{ const tp=TOPICS.find(x=>x[0]===t); return `<span class="chip">${esc(tp?tp[1]:t)}</span>`; }).join("");
  const ops = (s.opinions||[]).map(o=>`<div class="op"><div class="who">${esc(o.who)}${o.role?` <span>— ${esc(o.role)}</span>`:""}</div><div class="said">“${esc(o.said)}”</div></div>`).join("");
  const srcs = (s.sources||[]).map(x=> x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`:`<span class="s">${esc(x.name)}</span>`).join("");
  const nodes = storyNodes(s).map((c,i)=>`${i?`<span class="link" style="display:inline;padding:0 3px"></span>`:""}<span class="chip c-cyan">${esc(CHAIN_LABEL[c]||c)}</span>`).join("");
  const pubs = storyPubs(s);
  const body = `
    ${s.why?`<div class="why"><b class="lbl" style="display:block;margin-bottom:4px">Why it matters</b>${esc(s.why)}</div>`:""}
    ${nodes?`<div class="seg"><b>Chain</b><div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">${nodes}</div></div>`:""}
    ${s.facts&&s.facts.length?`<div class="seg"><b>Fact</b><ul>${s.facts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div>`:""}
    ${ops?`<div class="seg"><b>What people are saying</b>${ops}</div>`:""}
    ${s.interpretation?`<div class="seg"><b>Where accounts differ</b><p>${esc(s.interpretation)}</p></div>`:""}
    ${s.synthesis?`<div class="seg"><b>Claude synthesis</b><p>${esc(s.synthesis)}</p></div>`:""}
    ${s.connections&&s.connections.length?`<div class="seg"><b>Connection</b><ul>${s.connections.map(c=>`<li>${esc(c)}</li>`).join("")}</ul></div>`:""}
    ${srcs?`<div class="seg"><b>Sources</b><div class="srcs">${srcs}</div></div>`:""}`;
  if(bare) return body;
  return `<article class="story" data-id="${esc(s.id)}">
    <div class="top"><span class="chip c-mag">${esc(storyCat(s))}</span>
      <span class="lbl">${esc(niceDate(s.date))}${s.synthesized?" · synthesized from "+(s.sources||[]).length+" sources":""}</span>
      ${pubs.map(p=>`<span class="chip c-cyan">${esc(p)}</span>`).join("")}
      <h3>${esc(s.headline)}</h3></div>
    <div class="tags">${tags}</div>
    <p class="lead">${esc(s.summary)}</p>
    ${readMore(s)}
    <details><summary class="more">Fact · what people are saying · synthesis · connection · sources</summary>${body}</details>
  </article>`;
}
function visibleStories(){
  let list = stories;
  if(activeTopic) list = list.filter(s=>(s.tags||[]).includes(activeTopic));
  if(activeNode) list = list.filter(s=>storyNodes(s).includes(activeNode));
  if(activeSource) list = list.filter(s=>storyPubs(s).includes(activeSource));
  return [...list].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
}
function renderStories(){
  const sorted = visibleStories();
  $("#stories").innerHTML = sorted.length ? sorted.map(s=>storyHTML(s)).join("")
    : `<div class="empty">No stories match. The Morning Brief files them here each day.</div>`;
  $("#news-count").textContent = `${sorted.length} of ${stories.length} saved`;
  // freshness: a missed Morning Brief should be obvious, never silent
  const latest = stories.reduce((m,x)=>(x.date||"")>m?x.date:m, "");
  const fr = $("#news-fresh");
  if(!latest){ fr.textContent=""; fr.className="fresh"; }
  else {
    const age = dayDiff(latest, TODAY);
    fr.className = "fresh" + (age>1 ? " old" : "");
    fr.textContent = age<=0 ? `Up to date · latest story filed today (${niceDate(latest)})`
      : age===1 ? `Latest story filed yesterday (${niceDate(latest)}) · today's brief runs at 7:17 AM ET`
      : `Out of date · latest story is from ${niceDate(latest)}, ${age} days ago. The Morning Brief has not filed since then.`;
  }
  $("#c-news").textContent = stories.length || "";
  const used = new Map();
  stories.forEach(s=>(s.tags||[]).forEach(t=>used.set(t,(used.get(t)||0)+1)));
  $("#news-filter").innerHTML = used.size
    ? `<span class="fl">Topic</span>` + [...used.entries()].sort((a,b)=>b[1]-a[1])
        .map(([t,n])=>{ const tp=TOPICS.find(x=>x[0]===t);
          return `<span class="fchip ${activeTopic===t?"on":""}" data-topic="${esc(t)}" role="button" tabindex="0">${esc(tp?tp[1]:t)} <b>${n}</b></span>`; }).join("")
      + (activeTopic?`<span class="fchip" data-topic="" role="button" tabindex="0">clear</span>`:"") : "";
  const pubCount = new Map();
  stories.forEach(s=>storyPubs(s).forEach(p=>pubCount.set(p,(pubCount.get(p)||0)+1)));
  $("#src-filter").innerHTML = pubCount.size
    ? `<span class="fl">Source</span>` + [...pubCount.entries()].sort((a,b)=>b[1]-a[1])
        .map(([p,n])=>`<span class="fchip ${activeSource===p?"on":""}" data-src="${esc(p)}" role="button" tabindex="0">${esc(p)} <b>${n}</b></span>`).join("")
      + (activeSource?`<span class="fchip" data-src="" role="button" tabindex="0">clear</span>`:"") : "";
}

/* ============================================================
   knowledge
   ============================================================ */
function renderKnowledge(){
  const nodeCount = new Map();
  stories.forEach(s=>storyNodes(s).forEach(n=>nodeCount.set(n,(nodeCount.get(n)||0)+1)));
  $("#bigchain").innerHTML = CHAIN.map((c,i)=>{
    const n = nodeCount.get(c)||0;
    return `${i?`<span class="link"></span>`:""}<button class="node ${activeNode===c?"on":""}" data-node="${esc(c)}">
      <span class="lbl">${String(i+1).padStart(2,"0")}</span>
      <span class="nm">${esc(CHAIN_LABEL[c])}</span>
      <span class="ct">${n} ${n===1?"story":"stories"}</span></button>`;
  }).join("");
  const legacy = stories.some(s=>(s.chain||[]).some(c=>LEGACY_NODE[c]));
  $("#chain-note").textContent = legacy
    ? "Stories filed before 2026-09-11 used a finer-grained chain; they are mapped to the nearest node."
    : "";
  const counts = new Map();
  stories.forEach(s=>(s.tags||[]).forEach(t=>counts.set(t,(counts.get(t)||0)+1)));
  $("#topics").innerHTML = TOPICS.map(([slug,name,desc])=>`
    <button class="topic" data-topic="${esc(slug)}" aria-pressed="${activeTopic===slug}">
      <span class="n">${esc(name)}</span><span class="d">${esc(desc)}</span>
      <span class="c">${counts.get(slug)||0} ${counts.get(slug)===1?"story":"stories"}</span></button>`).join("");
  const sec = $("#know-stories-sec");
  if(activeTopic || activeNode){
    const t = TOPICS.find(x=>x[0]===activeTopic);
    $("#know-title").textContent = activeNode ? CHAIN_LABEL[activeNode] : (t?t[1]:activeTopic);
    const list = visibleStories();
    $("#know-stories").innerHTML = list.length?list.map(s=>storyHTML(s)).join(""):`<div class="empty">Nothing filed under this yet.</div>`;
    sec.hidden = false;
  } else sec.hidden = true;
}

/* ============================================================
   inbox
   ============================================================ */
// Recurring inbox items (2026-11-11): one document per repeating item; its `date` is the next
// occurrence. Ticking it off moves the date forward instead of finishing it.
const REPEAT_LABEL = {weekly:"every week", biweekly:"every 2 weeks", monthly:"every month"};
function nextRepeat(date, rep){
  const step = d=>{
    if(rep==="weekly") return addDays(d,7);
    if(rep==="biweekly") return addDays(d,14);
    if(rep==="monthly"){ // same day next month, clamped (Jan 31 → Feb 28)
      const [y,m,dd]=d.split("-").map(Number); const ny = m===12?y+1:y, nm = m===12?1:m+1;
      const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
      return `${ny}-${String(nm).padStart(2,"0")}-${String(Math.min(dd,last)).padStart(2,"0")}`;
    }
    return null;
  };
  let n = step(date);
  while(n && n <= TODAY) n = step(n);   // done late → jump to the next one still ahead
  return n;
}
async function completeItem(id, checked=true){
  const it = inbox.find(x=>x.id===id); if(!it) return;
  if(checked && it.repeat && REPEAT_LABEL[it.repeat]){
    const base = it.date || TODAY;
    let next = nextRepeat(base, it.repeat);
    // monthly items remember the day they were set for, so Jan 31 → Feb 28 → Mar 31
    if(it.repeat==="monthly" && it.day){ const [y,m]=next.split("-").map(Number); const last=new Date(Date.UTC(y,m,0)).getUTCDate();
      next = `${y}-${String(m).padStart(2,"0")}-${String(Math.min(it.day,last)).padStart(2,"0")}`; }
    await DB.doc("inbox/"+id).update({date:next, lastDone:TODAY, done:false});
  } else {
    await DB.doc("inbox/"+id).update({done:checked});
  }
}
function itemHTML(i){
  return `<div class="item${i.done?" checked":""}" data-id="${esc(i.id)}">
    <input type="checkbox" id="chk-${esc(i.id)}" ${i.done?"checked":""} aria-label="Done">
    <div class="body"><div class="txt">${esc(i.text)}</div>
      <div class="meta">${esc(i.kind)}${i.date?` · ${esc(niceDate(i.date))}`:""}${i.repeat&&REPEAT_LABEL[i.repeat]?` · <span style="color:var(--good)">↻ ${REPEAT_LABEL[i.repeat]}</span> <button class="ed" data-norep="${esc(i.id)}" title="Keep this item but stop it repeating">stop repeating</button>`:""}${i.lastDone?` · last done ${esc(niceDate(i.lastDone))}`:""}${i.added?` · added ${esc(niceDate(i.added))}`:""}</div></div>
    <button class="x" data-del="${esc(i.id)}" aria-label="Delete">×</button></div>`;
}
function renderInbox(){
  const open=inbox.filter(i=>!i.done), done=inbox.filter(i=>i.done);
  $("#inbox-open").innerHTML = open.length?open.map(itemHTML).join(""):`<div class="empty">Nothing in the inbox.</div>`;
  $("#inbox-done").innerHTML = done.length?done.map(itemHTML).join(""):`<div class="empty">Nothing completed yet.</div>`;
  $("#c-inbox").textContent = open.length || "";
}

/* ============================================================
   search
   ============================================================ */
function hl(text,q){
  const i=text.toLowerCase().indexOf(q);
  if(i<0) return esc(text.slice(0,160));
  const a=Math.max(0,i-50), b=Math.min(text.length,i+q.length+90);
  return (a?"…":"")+esc(text.slice(a,i))+"<mark>"+esc(text.slice(i,i+q.length))+"</mark>"+esc(text.slice(i+q.length,b))+(b<text.length?"…":"");
}
function runSearch(raw){
  const q=raw.trim().toLowerCase(); const box=$("#searchres");
  if(q.length<2){ box.hidden=true; box.innerHTML=""; document.querySelectorAll(".panel").forEach(p=>p.hidden = p.id!=="v-"+currentView); return; }
  const hits=[];
  stories.forEach(s=>{
    const blob=[s.headline,s.summary,s.why,s.synthesis,s.interpretation,(s.facts||[]).join(" "),
      (s.connections||[]).join(" "),(s.opinions||[]).map(o=>o.who+" "+o.role+" "+o.said).join(" "),
      (s.sources||[]).map(x=>x.name).join(" "),(s.tags||[]).join(" ")].filter(Boolean).join(" · ");
    if(blob.toLowerCase().includes(q)) hits.push({where:`Story · ${niceDate(s.date)} · ${storyCat(s)}`, t:s.headline, s:hl(blob,q)});
  });
  assignments.forEach(a=>{
    const blob=[a.name,a.course,a.details,a.type].filter(Boolean).join(" · ");
    if(blob.toLowerCase().includes(q)) hits.push({where:`Assignment${isDropped(a)?" · dropped course":""}${a.due?" · due "+niceDate(a.due):""}`, t:a.name, s:hl(blob,q)});
  });
  inbox.forEach(i=>{ const blob=[i.text,i.kind].join(" · ");
    if(blob.toLowerCase().includes(q)) hits.push({where:`Inbox · ${i.kind}`, t:i.text, s:hl(blob,q)}); });
  quotes.forEach(qt=>{ const blob=[qt.quote,qt.author,qt.theme,qt.source].filter(Boolean).join(" · ");
    if(blob.toLowerCase().includes(q)) hits.push({where:`Daily theme · ${niceDate(qt.date)}`, t:qt.theme, s:hl(qt.quote+" — "+qt.author,q)}); });
  TOPICS.forEach(([slug,name,desc])=>{ const blob=name+" · "+desc;
    if(blob.toLowerCase().includes(q)) hits.push({where:"Topic", t:name, s:hl(desc,q)}); });
  REGISTRAR.forEach(([d,txt])=>{ if(txt.toLowerCase().includes(q)) hits.push({where:`Registrar · ${niceDate(d)}`, t:txt, s:""}); });
  CLASSES.filter(c=>c.date>=TODAY).slice(0,400).forEach(c=>{ if((c.title+" "+c.loc).toLowerCase().includes(q))
    hits.push({where:`Class · ${niceDate(c.date)}`, t:`${c.title} — ${t12(c.s)}`, s:c.loc}); });
  document.querySelectorAll(".panel").forEach(p=>p.hidden=true);
  box.hidden=false;
  box.innerHTML = `<div class="card pad"><div class="cardhead"><h2>${hits.length} result${hits.length===1?"":"s"} for “${esc(raw.trim())}”</h2><span class="rule"></span></div>`
    + (hits.length?hits.slice(0,60).map(h=>`<div class="hit"><div class="where">${esc(h.where)}</div><div class="t">${esc(h.t)}</div>${h.s?`<div class="s">${h.s}</div>`:""}</div>`).join("")
      :`<div class="empty">Nothing matches. Only saved stories, assignments, inbox items, themes, topics and calendar entries are searched.</div>`)
    + `</div>`;
}

/* ============================================================
   status
   ============================================================ */
function renderStatus(){
  const rows = [
    ["Calendars", meta.calendarAsOf ? `iCloud cache · ${meta.calendarAsOf}` : "iCloud cache", true],
    ["Assignments", assignments.length ? `${assignments.length} rows · ${meta.assignmentsAsOf||"—"}` : "not connected", assignments.length>0],
    ["News", stories.length ? `${stories.length} archived` : "none yet", stories.length>0],
    ["Themes", quotes.length ? `${quotes.length} logged` : "none yet", quotes.length>0],
    ["Morning brief", brief ? `last run ${brief.date}` : "not run yet", !!brief],
    ["Storage", DB ? "live" : "unavailable in this view", !!DB]
  ];
  $("#status").innerHTML = rows.map(([k,v,ok])=>`<span><b>${esc(k)}</b> <span class="${ok?"":"off"}">${esc(v)}</span></span>`).join("");
}


/* ============================================================
   Looking Ahead — month calendar + any day's shape, editable.
   Mike's events live in `events`; changes to the built-in
   Autumn/Home calendars live in `caledits/main`.
   ============================================================ */
let calMonth = TODAY.slice(0,7), calSel = TODAY, AH_BUSY = [], calEdit = null, evDaysSel = [];
function monthLabel(ym){ return new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"long",year:"numeric"}).format(new Date(ym+"-15T12:00:00Z")); }
function shiftMonth(ym,n){ const d=new Date(ym+"-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth()+n); return d.toISOString().slice(0,7); }
function longDay(iso){ return new Intl.DateTimeFormat("en-US",{timeZone:"UTC",weekday:"long",month:"long",day:"numeric",year: iso.slice(0,4)!==TODAY.slice(0,4)?"numeric":undefined}).format(new Date(iso+"T12:00:00Z")); }
function durTxt(m){ return m>=60 ? `${Math.floor(m/60)}h${m%60?" "+m%60+"m":""}` : `${m}m`; }
function dueOn(iso){ return assignments.filter(a=>!isDropped(a) && a.due===iso); }

// U.S. holidays and calendar days worth seeing in a month view (computed, any year)
let calShowRoutine = false;
try{ calShowRoutine = localStorage.getItem("pos.calRoutine")==="1"; }catch(e){}
const _holCache = {};
function holidaysOn(iso){
  const y = +iso.slice(0,4);
  if(!_holCache[y]){
    const d = (m,day)=>`${y}-${String(m).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    const nth = (m,wd,n)=>{ const f=new Date(Date.UTC(y,m-1,1)).getUTCDay(); return d(m, 1+((wd-f+7)%7)+7*(n-1)); };
    const last = (m,wd)=>{ const L=new Date(Date.UTC(y,m,0)); return d(m, L.getUTCDate()-((L.getUTCDay()-wd+7)%7)); };
    const H = {};
    const add = (k,v)=>{ (H[k]=H[k]||[]).push(v); };
    add(d(1,1),"New Year's Day"); add(nth(1,1,3),"Martin Luther King Jr. Day"); add(d(2,14),"Valentine's Day");
    add(nth(2,1,3),"Presidents' Day"); add(nth(3,0,2),"Daylight Saving Time starts"); add(nth(5,0,2),"Mother's Day");
    add(last(5,1),"Memorial Day"); add(nth(6,0,3),"Father's Day"); add(d(6,19),"Juneteenth"); add(d(7,4),"Independence Day");
    add(nth(9,1,1),"Labor Day"); add(nth(10,1,2),"Columbus / Indigenous Peoples' Day"); add(d(10,31),"Halloween");
    add(nth(11,0,1),"Daylight Saving Time ends");
    if(y%2===0){ const fm=nth(11,1,1); add(addDays(fm,1),"Election Day"); }
    add(d(11,11),"Veterans Day"); const tg=nth(11,4,4); add(tg,"Thanksgiving Day"); add(addDays(tg,1),"Black Friday");
    add(d(12,24),"Christmas Eve"); add(d(12,25),"Christmas Day"); add(d(12,31),"New Year's Eve");
    _holCache[y]=H;
  }
  return _holCache[y][iso] || [];
}
function renderAhead(){
  if(!$("#cal-grid")) return;
  $("#cal-title").textContent = monthLabel(calMonth);
  const first = calMonth+"-01";
  const start = addDays(first, -weekdayIdx(first));
  const dim = new Date(Date.UTC(+calMonth.slice(0,4), +calMonth.slice(5,7), 0)).getUTCDate();
  const weeks = Math.ceil((weekdayIdx(first)+dim)/7);
  let html = "";
  for(let i=0;i<weeks*7;i++){
    const iso = addDays(start,i);
    const items = busyItems(iso);
    const mine = items.filter(x=>x.src==="ev");
    const cls = items.filter(x=>x.kind==="class");
    const due = dueOn(iso).filter(a=>!a.done);
    // a month cell shows what's special about the day: your own events first, then classes
    // Google-style month cell: holidays, assignments due, your events, classes, then (optional)
    // your routine — up to 5 lines, the rest as "+N more"; hover lists everything
    const hol = holidaysOn(iso);
    const routine = calShowRoutine ? items.filter(x=>x.src!=="ev" && x.kind!=="class") : [];
    const lines = [
      ...hol.map(h=>`<span class="cal-chip hol">${esc(h)}</span>`),
      ...due.map(a=>{ const i=courseInfo(a.course); return `<span class="cal-chip duec${i?" cc":""}" ${i?`style="--cc:${i.line||i.c}"`:""}>Due · ${esc(a.name||"")}</span>`; }),
      ...[...mine, ...cls.filter(c=>!mine.includes(c)), ...routine].sort((a,b)=>mins(a.s)-mins(b.s)).map(x=>`<span class="cal-chip k-${kindClass(x.kind)}${ccCls(x)}" style="${ccSty(x)}"><span class="tm">${esc(t12(x.s).replace(":00","").replace(" ","").toLowerCase())}</span>${esc(ccSty(x)?courseInfo(x.title).short:x.title)}</span>`)
    ];
    const MAX = 5;
    const shownLines = lines.length>MAX ? lines.slice(0,MAX-1) : lines;
    const hidden = lines.length - shownLines.length + Math.max(0, items.length - mine.length - cls.filter(c=>!mine.includes(c)).length - routine.length);
    const tip = [longDay(iso), ...hol, ...due.map(a=>"Due: "+(a.course?a.course+" ":"")+a.name), ...items.map(x=>t12(x.s)+"  "+x.title)].join("\n");
    const c = ["cal-cell", iso.slice(0,7)!==calMonth?"out":"", iso<TODAY?"past":"", iso===TODAY?"today":"", iso===calSel?"sel":""].join(" ");
    html += `<button type="button" class="${c}" data-calday="${iso}" title="${esc(tip)}" aria-label="${esc(longDay(iso))}: ${items.length} item${items.length===1?"":"s"}${due.length?`, ${due.length} due`:""}">
      <span class="dn"><b>${Number(iso.slice(8))}</b>${due.length?`<span class="due" title="${due.length} assignment${due.length>1?"s":""} due"></span>`:""}</span>
      ${shownLines.join("")}
      ${hidden>0?`<span class="more">+${hidden} more</span>`:""}
      <span class="dots">${mine.slice(0,3).map(()=>"<i></i>").join("")}</span>
    </button>`;
  }
  $("#cal-grid").innerHTML = html;
  renderMini();
  $("#cal-note").textContent = DB ? "" : "Viewing only — sign in to save events";
  renderDay();
}

function renderDay(){
  const iso = calSel;
  $("#day-title").textContent = longDay(iso);
  const dd = dayDiff(TODAY, iso);
  $("#day-rel").textContent = dd===0 ? "Today" : dd===1 ? "Tomorrow" : dd===-1 ? "Yesterday" : dd>0 ? `In ${dd} days` : `${-dd} days ago`;
  drawDay(iso, "#ah-desk", "#ah-mob", true);
  const items = scheduleFor(iso);
  const busy = AH_BUSY, free = items.filter(i=>i.kind==="free");
  const freeMin = free.reduce((n,f)=>n+(mins(f.e)-mins(f.s)),0);
  const clash = overlapsIn(items);
  const longest = free.length ? free.reduce((a,b)=>(mins(b.e)-mins(b.s))>(mins(a.e)-mins(a.s))?b:a) : null;
  $("#day-sum").innerHTML = `<b>${busy.length}</b> on the calendar`
    + (clash.length?` · <span style="color:var(--warn)">overlap on the calendar</span>`:"")
    + (()=>{ const at = attentionSplit(items, iso); return ` · deep focus <b>${hmTxt(at.deep)}</b> · protected <b>${hmTxt(at.rel+at.leisure)}</b>`; })();
  const due = dueOn(iso);
  let list = busy.map((x,i)=>`<div class="drow k-${kindClass(x.kind)}${ccCls(x)}" style="${ccSty(x)}">
      <div class="t">${esc(t12(x.s))}<br>${esc(t12(x.e))}</div>
      <div style="min-width:0"><div class="ti">${esc(x.title)}${attentionOf(x, iso)!=="busy"?`<span class="tag att att-${attentionOf(x, iso)}">${ATT[attentionOf(x, iso)]}</span>`:""}${x.src==="ev"?`<span class="tag mine">yours</span>`:""}${x.recurring?`<span class="tag">repeats</span>`:""}</div>
        <div class="mt">${esc([x.meta, x.notes, x.src==="ev"?x.rtext:x.cal].filter(Boolean).join(" · "))}</div></div>
      <button class="ed" type="button" data-calocc="${i}">Edit</button></div>`).join("");
  list = `<div class="day-hint">Tap an item above to edit or remove it, or tap an empty spot to add something there.</div>` + list;
  if(!busy.length) list = `<div class="empty">Nothing scheduled. Tap “+ Add event” or an empty spot above.</div>`;
  if(due.length) list += `<div class="dsec">Assignments due</div>` + due.map(a=>`<div class="duerow"><span class="c">${courseTag(a.course)}</span><span style="${a.done?"text-decoration:line-through;color:var(--ink-3)":""}">${esc(a.name||"")}</span></div>`).join("");
  $("#day-list").innerHTML = list;
}

function drawDaysBtns(){
  $("#ev-days").innerHTML = WD.map((d,i)=>`<button type="button" data-evday="${i}" aria-pressed="${evDaysSel.includes(i)}">${d.slice(0,2)}</button>`).join("");
}
function syncRepeatUI(){
  const r = $("#ev-repeat").value;
  const scopeOne = calEdit && ($("input[name=ev-scope]:checked")||{}).value==="one";
  $("#ev-repeat").disabled = !!scopeOne;
  $("#ev-until-wrap").hidden = !r || scopeOne;
  $("#ev-days-wrap").hidden = !(r==="weekly"||r==="biweekly") || scopeOne;
}
function openEvForm(occ, preset){
  calEdit = occ || null;
  const f = $("#ev-form");
  let ev = null;
  if(occ && occ.src==="ev") ev = events.find(e=>e.id===occ.id);
  const date = occ ? occ.occ : calSel;
  $("#ev-form-title").textContent = occ ? (occ.src==="ev" ? "Edit event" : `Edit · from your ${occ.cal}`) : `New event · ${longDay(date)}`;
  const multiEv = ev && ev.endDate && ev.endDate > ev.date && !(ev.repeat&&ev.repeat.freq);
  $("#ev-title").value = ev ? (ev.title||"") : occ ? occ.title : "";
  $("#ev-date").value = multiEv ? ev.date : date;
  $("#ev-enddate").value = multiEv ? ev.endDate : "";
  $("#ev-s").value = multiEv ? ev.s : occ ? occ.s : (preset&&preset.s) || "";
  $("#ev-e").value = multiEv ? ev.e : occ ? occ.e : (preset&&preset.e) || "";
  $("#ev-kind").value = occ ? (occ.kind==="meeting"||["class","hw","gym","call"].includes(occ.kind) ? occ.kind : "other") : "meeting";
  $("#ev-loc").value = occ ? (occ.meta||"") : "";
  $("#ev-notes").value = ev ? (ev.notes||"") : "";
  let rep = "", until = "";
  if(ev && ev.repeat && ev.repeat.freq){ rep = ev.repeat.freq; until = ev.repeat.until||""; evDaysSel = evDays(ev); }
  else if(occ && occ.src==="builtin" && occ.recurring){ rep = "weekly"; until = occ.until||""; evDaysSel = [weekdayIdx(date)]; }
  else evDaysSel = [weekdayIdx(date)];
  $("#ev-repeat").value = rep; $("#ev-until").value = until;
  drawDaysBtns();
  // which occurrences a change applies to
  const sc = $("#ev-scope");
  if(occ && occ.recurring){
    const opts = occ.src==="ev"
      ? [["one","This event only"],["following","This and following"],["all","All events in the series"]]
      : [["one","This day only"],["following","This and all following"]];
    sc.innerHTML = `<span class="lbl">Apply changes to</span>` + opts.map(([v,l],i)=>`<label><input type="radio" name="ev-scope" value="${v}" ${i===0?"checked":""}> ${l}</label>`).join("");
    sc.hidden = false;
  } else { sc.innerHTML = ""; sc.hidden = true; }
  $("#ev-delete").hidden = !occ; $("#ev-delete").dataset.confirm=""; $("#ev-delete").textContent = occ && occ.src==="builtin" ? "Remove" : "Delete";
  $("#ev-note").textContent = "";
  f.hidden = false; syncRepeatUI();
  f.scrollIntoView({block:"nearest", behavior:"smooth"});
  if(!occ) $("#ev-title").focus();
}
function closeEvForm(){ $("#ev-form").hidden = true; calEdit = null; }
function readEvForm(){
  const title=$("#ev-title").value.trim(), date=$("#ev-date").value, s=$("#ev-s").value, e=$("#ev-e").value;
  if(!title) return {err:"Give the event a title."};
  if(!date) return {err:"Pick a date."};
  if(!s || !e) return {err:"Add a start and end time."};
  let endDate = $("#ev-enddate").value || null;
  if(endDate && endDate < date) return {err:"The end date is before the start date."};
  if(endDate === date) endDate = null;
  if(!endDate && mins(e) <= mins(s)) return {err:"The end time has to be after the start time. For an event that goes past midnight, set an end date."};
  const freq=$("#ev-repeat").value, until=$("#ev-until").value||null;
  if(endDate && freq) return {err:"A multi-day event can't repeat. Clear the end date or set Repeat to “Does not repeat”."};
  if(freq && until && until < date) return {err:"“Ends on” is before the event's date."};
  let repeat = null;
  if(freq){ repeat = {freq, until}; if(freq==="weekly"||freq==="biweekly") repeat.days = (evDaysSel.length?evDaysSel:[weekdayIdx(date)]).slice().sort(); }
  return {rec:{title, date, endDate, s, e, kind:$("#ev-kind").value, loc:$("#ev-loc").value.trim(), notes:$("#ev-notes").value.trim(), repeat, updated:TODAY}};
}
async function saveCalEdits(next){ await DB.doc("caledits/main").set({days:next.days||{}, from:next.from||{}, updated:TODAY}); }
function cloneEdits(){ return {days:JSON.parse(JSON.stringify(caledits.days||{})), from:{...(caledits.from||{})}}; }
async function evSave(){
  if(!DB){ $("#ev-note").textContent = "Saving needs your signed-in AURA — nothing was saved."; return; }
  const r = readEvForm(); if(r.err){ $("#ev-note").textContent = r.err; return; }
  const rec = r.rec, occ = calEdit;
  const scope = occ && occ.recurring ? ($("input[name=ev-scope]:checked")||{}).value : "all";
  const add = x => DB.collection("events").add({skip:[], added:TODAY, ...x});
  if(!occ){ await add(rec); }
  else if(occ.src==="ev"){
    const ev = events.find(e=>e.id===occ.id); if(!ev) throw new Error("gone");
    if(!occ.recurring || scope==="all" || (scope==="following" && occ.occ<=ev.date)){
      if(occ.recurring){ // keep the series anchored; moving the date moves the whole series
        rec.date = addDays(ev.date, dayDiff(occ.occ, rec.date));
      }
      await DB.doc("events/"+ev.id).update(rec);
    } else if(scope==="one"){
      await DB.doc("events/"+ev.id).update({skip:[...new Set([...(ev.skip||[]), occ.occ])], updated:TODAY});
      await add({...rec, repeat:null, parent:ev.id});
    } else { // this and following: end the old series the day before, start a new one
      await DB.doc("events/"+ev.id).update({repeat:{...ev.repeat, until:addDays(occ.occ,-1)}, updated:TODAY});
      await add({...rec, parent:ev.id});
    }
  } else { // built-in calendar item: hide it, then add Mike's version as his own event
    const next = cloneEdits();
    if(scope==="following"){ next.from[occ.skey] = occ.occ; await saveCalEdits(next); await add({...rec, from:occ.skey}); }
    else { next.days[occ.occ] = [...new Set([...(next.days[occ.occ]||[]), occ.bkey])]; await saveCalEdits(next); await add({...rec, repeat:null, from:occ.bkey}); }
  }
  calSel = rec.date; calMonth = rec.date.slice(0,7);
  closeEvForm(); renderAhead();
}
async function evDelete(){
  const occ = calEdit; if(!occ) return;
  if(!DB){ $("#ev-note").textContent = "Saving needs your signed-in AURA — nothing was changed."; return; }
  const btn = $("#ev-delete");
  if(btn.dataset.confirm!=="1"){ btn.dataset.confirm="1"; btn.textContent="Tap again to confirm"; setTimeout(()=>{ if(btn.dataset.confirm==="1"){ btn.dataset.confirm=""; btn.textContent = occ.src==="builtin"?"Remove":"Delete"; } },4000); return; }
  const scope = occ.recurring ? ($("input[name=ev-scope]:checked")||{}).value : "all";
  if(occ.src==="ev"){
    const ev = events.find(e=>e.id===occ.id); if(!ev) return closeEvForm();
    if(!occ.recurring || scope==="all" || (scope==="following" && occ.occ<=ev.date)) await DB.doc("events/"+ev.id).delete();
    else if(scope==="one") await DB.doc("events/"+ev.id).update({skip:[...new Set([...(ev.skip||[]), occ.occ])], updated:TODAY});
    else await DB.doc("events/"+ev.id).update({repeat:{...ev.repeat, until:addDays(occ.occ,-1)}, updated:TODAY});
  } else {
    const next = cloneEdits();
    if(scope==="following") next.from[occ.skey] = occ.occ;
    else next.days[occ.occ] = [...new Set([...(next.days[occ.occ]||[]), occ.bkey])];
    await saveCalEdits(next);
  }
  closeEvForm(); renderAhead();
}

$("#cal-routine").checked = calShowRoutine;
$("#cal-routine").addEventListener("change", e=>{ calShowRoutine=e.target.checked; try{ localStorage.setItem("pos.calRoutine", calShowRoutine?"1":"0"); }catch(_){} renderAhead(); });
$("#cal-prev").addEventListener("click", ()=>{ calMonth = shiftMonth(calMonth,-1); renderAhead(); });
$("#cal-next").addEventListener("click", ()=>{ calMonth = shiftMonth(calMonth, 1); renderAhead(); });
$("#cal-today").addEventListener("click", ()=>{ calMonth = TODAY.slice(0,7); calSel = TODAY; closeEvForm(); renderAhead(); });
$("#day-prev").addEventListener("click", ()=>{ calSel = addDays(calSel,-1); calMonth = calSel.slice(0,7); closeEvForm(); renderAhead(); });
$("#day-next").addEventListener("click", ()=>{ calSel = addDays(calSel, 1); calMonth = calSel.slice(0,7); closeEvForm(); renderAhead(); });
$("#ev-addbtn").addEventListener("click", ()=>openEvForm(null));
$("#ev-cancel").addEventListener("click", closeEvForm);
$("#ev-repeat").addEventListener("change", ()=>{ if(!evDaysSel.length) evDaysSel=[weekdayIdx($("#ev-date").value||calSel)]; drawDaysBtns(); syncRepeatUI(); });
$("#ev-date").addEventListener("change", e=>{
  // a weekly event follows its date to the new weekday, as in Google Calendar
  const v=e.target.value; if(v && evDaysSel.length===1){ evDaysSel=[weekdayIdx(v)]; drawDaysBtns(); }
});
$("#ev-scope").addEventListener("change", syncRepeatUI);
$("#ev-form").addEventListener("submit", async e=>{
  e.preventDefault();
  const b=$("#ev-save"); if(b.disabled) return; b.disabled=true;
  try{ await evSave(); }catch(err){ $("#ev-note").textContent = err && err.code==="quota_exceeded" ? "Storage is full — delete some old events and try again." : "That didn't save. Try again in a moment."; }
  b.disabled=false;
});
$("#ev-delete").addEventListener("click", async ()=>{
  try{ await evDelete(); }catch(err){ $("#ev-note").textContent = "That didn't go through. Try again in a moment."; }
});
document.addEventListener("click", e=>{
  const d=e.target.closest("[data-calday]");
  if(d){ calSel=d.dataset.calday; if(calSel.slice(0,7)!==calMonth) calMonth=calSel.slice(0,7); closeEvForm(); renderAhead();
         $(".cal-day").scrollIntoView({block:"start", behavior:"smooth"}); return; }
  const o=e.target.closest("[data-calocc]");
  if(o){ const occ=AH_BUSY[Number(o.dataset.calocc)]; if(occ) openEvForm(occ); return; }
  const fr=e.target.closest("[data-calfree]");
  if(fr){ const [a,b]=fr.dataset.calfree.split("|"); const s=a, e2=mins(b)-mins(a)>=60 ? `${String(Math.floor((mins(a)+60)/60)).padStart(2,"0")}:${String((mins(a)+60)%60).padStart(2,"0")}` : b; openEvForm(null,{s, e:e2}); return; }
  const db=e.target.closest("[data-evday]");
  if(db){ const i=Number(db.dataset.evday); evDaysSel = evDaysSel.includes(i) ? evDaysSel.filter(x=>x!==i) : [...evDaysSel,i]; drawDaysBtns(); }
});

/* Today tab — compact Looking Ahead (mini month + one day) */
let miniMonth = TODAY.slice(0,7), miniSel = addDays(TODAY,1);
function renderMini(){
  if(!$("#mini-grid")) return;
  $("#mini-title").textContent = monthLabel(miniMonth);
  const first = miniMonth+"-01", start = addDays(first,-weekdayIdx(first));
  const dim = new Date(Date.UTC(+miniMonth.slice(0,4), +miniMonth.slice(5,7), 0)).getUTCDate();
  const weeks = Math.ceil((weekdayIdx(first)+dim)/7);
  let h = "";
  for(let i=0;i<weeks*7;i++){
    const iso = addDays(start,i);
    const mine = busyItems(iso).filter(x=>x.src==="ev").length;
    const due = dueOn(iso).filter(a=>!a.done).length;
    const c = ["mini-cell", iso.slice(0,7)!==miniMonth?"out":"", iso<TODAY?"past":"", iso===TODAY?"today":"", iso===miniSel?"sel":""].join(" ");
    h += `<button type="button" class="${c}" data-miniday="${iso}" aria-label="${esc(longDay(iso))}${mine?`, ${mine} of your events`:""}${due?`, ${due} due`:""}">
      <b>${Number(iso.slice(8))}</b><span class="md">${"<i></i>".repeat(Math.min(mine,3))}${due?'<i class="due"></i>':""}</span></button>`;
  }
  $("#mini-grid").innerHTML = h;
  const iso = miniSel, dd = dayDiff(TODAY, iso);
  $("#mini-rel").textContent = dd===0 ? "Today" : dd===1 ? "Tomorrow" : dd===-1 ? "Yesterday" : dd>0 ? `In ${dd} days` : `${-dd} days ago`;
  $("#mini-dayttl").textContent = new Intl.DateTimeFormat("en-US",{timeZone:"UTC",weekday:"long",month:"short",day:"numeric"}).format(new Date(iso+"T12:00:00Z"));
  const items = scheduleFor(iso), busy = items.filter(x=>x.kind!=="free");
  const free = items.filter(x=>x.kind==="free"), freeMin = free.reduce((n,f)=>n+(mins(f.e)-mins(f.s)),0);
  const span = TL_END-TL_START, pos = m => ((Math.max(TL_START,Math.min(TL_END,m))-TL_START)/span)*100;
  let strip = busy.map(x=>`<span class="b k-${kindClass(x.kind)}${ccCls(x)}" style="${ccSty(x)}left:${pos(mins(x.s))}%;width:${Math.max(pos(mins(x.e))-pos(mins(x.s)),.8)}%"
      data-tt="${esc(x.title)}" data-tm="${esc(t12(x.s)+"–"+t12(x.e))}" data-ts="${esc(x.cal)}"></span>`).join("");
  if(iso===TODAY){ const nm=nowMins(); if(nm>=TL_START && nm<=TL_END) strip += `<span class="nw" style="left:${pos(nm)}%"></span>`; }
  $("#mini-strip").innerHTML = strip;
  if(!$("#mini-axis")) $("#mini-strip").insertAdjacentHTML("afterend", `<div class="mini-axis" id="mini-axis"><span>6a</span><span>10a</span><span>2p</span><span>6p</span><span>11p</span></div>`);
  $("#mini-sum").textContent = `${busy.length} on the calendar · ${durTxt(freeMin)} free`;
  const due = dueOn(iso).filter(a=>!a.done);
  // your own events and classes first; routine items fill the rest
  const ranked = [...busy].sort((a,b)=>((a.src==="ev"?0:a.kind==="class"?1:2)-(b.src==="ev"?0:b.kind==="class"?1:2)) || mins(a.s)-mins(b.s));
  const shown = new Set(ranked.slice(0,6));
  let list = busy.filter(x=>shown.has(x)).map(x=>`<div class="mr k-${kindClass(x.kind)}${ccCls(x)} ${x.src==="ev"?"mine":""}" style="${ccSty(x)}" data-miniopen="${iso}" role="button" tabindex="0">
      <span class="t">${esc(t12(x.s))}</span><span class="ti">${esc(x.title)}</span></div>`).join("");
  list += due.map(a=>`<div class="mr due"><span class="t">DUE</span><span class="ti">${courseInfo(a.course)?courseTag(a.course)+" "+esc(a.name):esc((a.course?a.course+" · ":"")+a.name)}</span></div>`).join("");
  if(!busy.length && !due.length) list = `<div class="empty" style="padding:10px 12px">Nothing scheduled.</div>`;
  if(busy.length>6) list += `<button class="more" type="button" data-miniopen="${iso}">+ ${busy.length-6} more · open day</button>`;
  $("#mini-list").innerHTML = list;
}
function openAheadAt(iso, add){
  calSel = iso; calMonth = iso.slice(0,7); show("ahead"); closeEvForm(); renderAhead();
  window.scrollTo({top:0});
  if(add) openEvForm(null);
}
$("#mini-prev").addEventListener("click", ()=>{ miniMonth = shiftMonth(miniMonth,-1); renderMini(); });
$("#mini-next").addEventListener("click", ()=>{ miniMonth = shiftMonth(miniMonth, 1); renderMini(); });
$("#mini-open").addEventListener("click", ()=>openAheadAt(miniSel));
$("#mini-add").addEventListener("click", ()=>openAheadAt(miniSel, true));
document.addEventListener("click", e=>{
  const d=e.target.closest("[data-miniday]");
  if(d){ miniSel=d.dataset.miniday; if(miniSel.slice(0,7)!==miniMonth) miniMonth=miniSel.slice(0,7); renderMini(); return; }
  const o=e.target.closest("[data-miniopen]");
  if(o) openAheadAt(o.dataset.miniopen);
});

/* ============================================================
   views + interaction
   ============================================================ */
let currentView = "today";
function show(v){
  currentView = v;
  $("#q").value=""; $("#searchres").hidden=true;
  document.querySelectorAll("#tabs button").forEach(b=>b.setAttribute("aria-selected", String(b.dataset.v===v)));
  document.querySelectorAll(".panel").forEach(p=>p.hidden = p.id!=="v-"+v);
  try{ localStorage.setItem("pos.view", v); }catch(e){}
  setCurView(v);
  closeDrawer();
}
/* ---------- side menu: the three-line button opens the list of tabs ---------- */
function setCurView(v){
  const b=document.querySelector('#tabs button[data-v="'+v+'"]'), el=$("#cur-view");
  if(!el) return;
  let t=""; if(b){ b.childNodes.forEach(n=>{ if(n.nodeType===3) t+=n.textContent; }); }
  el.textContent = t.trim() || "Menu";
}
function dragOn(){ try{ return !!tabDrag.active; }catch(e){ return false; } }
function openDrawer(){
  document.body.classList.add("drawer-open");
  $("#drawer-scrim").hidden=false; $("#drawer").setAttribute("aria-hidden","false");
  $("#menu-btn").setAttribute("aria-expanded","true");
  const cur=document.querySelector('#tabs button[aria-selected="true"]')||document.querySelector("#tabs button");
  setTimeout(()=>{ try{ cur && cur.focus({preventScroll:true}); }catch(e){} }, 60);
}
function closeDrawer(){
  if(!document.body.classList.contains("drawer-open")) return;
  if(dragOn()) return;
  document.body.classList.remove("drawer-open");
  $("#drawer-scrim").hidden=true; $("#drawer").setAttribute("aria-hidden","true");
  $("#menu-btn").setAttribute("aria-expanded","false");
}
/* on a computer (900px and wider) the button turns a docked menu on and off; on a phone it slides in */
const deskMQ = window.matchMedia("(min-width:900px)");
function setSide(on){
  document.body.classList.toggle("side-on", on);
  try{ localStorage.setItem("pos.side", on?"1":"0"); }catch(e){}
  syncMenuAria();
}
function syncMenuAria(){
  const open = deskMQ.matches ? document.body.classList.contains("side-on") : document.body.classList.contains("drawer-open");
  $("#menu-btn").setAttribute("aria-expanded", String(open));
  $("#drawer").setAttribute("aria-hidden", String(!open));
}
try{ if(localStorage.getItem("pos.side")==="1") document.body.classList.add("side-on"); }catch(e){}
syncMenuAria();
deskMQ.addEventListener("change", ()=>{ if(deskMQ.matches) closeDrawer(); syncMenuAria(); });
$("#menu-btn").addEventListener("click", ()=>{
  if(deskMQ.matches) return setSide(!document.body.classList.contains("side-on"));
  document.body.classList.contains("drawer-open") ? closeDrawer() : openDrawer();
});
$("#drawer-x").addEventListener("click", ()=>{ if(deskMQ.matches) setSide(false); else closeDrawer(); });
$("#drawer-scrim").addEventListener("click", closeDrawer);
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && !dragOn()) closeDrawer(); });
$("#tabs").addEventListener("click", e=>{
  const b=e.target.closest("button[data-v]");
  if(b && b===tabDrag.dropped){ tabDrag.dropped=null; return; }   // the click that ends a drag isn't a tab switch
  if(b) show(b.dataset.v); });

/* ---------- reorder tabs: press and hold a tab, then drag it ----------
   The order is saved in the database (prefs/tabs) so it follows Mike to every device. */
const tabDrag = {timer:null, el:null, active:false, sx:0, sy:0, dropped:null};
function tabOrder(){ return [...document.querySelectorAll("#tabs button[data-v]")].map(b=>b.dataset.v); }
function applyTabOrder(order){
  if(!Array.isArray(order)) return;
  order = order.map(v=>v==="know"?"studio":v);   // Knowledge tab was replaced by Studio
  if(!order.includes("opps") && document.querySelector('#tabs button[data-v="opps"]')){ order=order.slice(); const i=order.indexOf("today"); order.splice(i<0?0:i+1,0,"opps"); }
  if(!order.includes("gym")){ order=order.slice(); const i=order.indexOf("assign"); order.splice(i<0?Math.min(2,order.length):i,0,"gym"); }
  const nav=$("#tabs"), byV={};
  nav.querySelectorAll("button[data-v]").forEach(b=>byV[b.dataset.v]=b);
  order.forEach(v=>{ if(byV[v]){ nav.appendChild(byV[v]); delete byV[v]; } });
  Object.values(byV).forEach(b=>nav.appendChild(b));   // tabs added later keep a place at the end
}
async function saveTabOrder(){
  const order = tabOrder();
  try{ localStorage.setItem("pos.tabs", JSON.stringify(order)); }catch(e){}
  if(DB){ try{ await DB.doc("prefs/tabs").set({order, updated:TODAY}); }catch(e){} }
}
try{ applyTabOrder(JSON.parse(localStorage.getItem("pos.tabs")||"null")); }catch(e){}
function endTabDrag(save){
  clearTimeout(tabDrag.timer); tabDrag.timer=null;
  if(tabDrag.active){
    tabDrag.el.classList.remove("lifted"); $("#tabs").classList.remove("reordering");
    tabDrag.dropped = tabDrag.el;
    $("#tabhint").textContent = "";
    if(save) saveTabOrder();
  }
  tabDrag.active=false; tabDrag.el=null;
}
$("#tabs").addEventListener("pointerdown", e=>{
  const b=e.target.closest("button[data-v]"); if(!b || e.button>0) return;
  tabDrag.dropped=null; tabDrag.el=b; tabDrag.sx=e.clientX; tabDrag.sy=e.clientY;
  tabDrag.timer=setTimeout(()=>{
    tabDrag.active=true; b.classList.add("lifted"); $("#tabs").classList.add("reordering");
    try{ b.setPointerCapture(e.pointerId); }catch(_){}
    try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
    $("#tabhint").textContent = "Drag to move · let go to drop";
  }, 350);
});
$("#tabs").addEventListener("pointermove", e=>{
  if(!tabDrag.el) return;
  if(!tabDrag.active){
    // moved before the hold finished: it's a scroll or a click, not a reorder
    if(Math.hypot(e.clientX-tabDrag.sx, e.clientY-tabDrag.sy) > 8){ clearTimeout(tabDrag.timer); tabDrag.el=null; }
    return;
  }
  e.preventDefault();
  const nav=$("#tabs"), me=tabDrag.el;
  const others=[...nav.querySelectorAll("button[data-v]")].filter(b=>b!==me);
  // drop before the first tab whose centre is past the pointer (works when tabs wrap or scroll)
  // the tabs are a vertical list in the side menu: drop before the first tab whose middle is below the pointer
  let target=null;
  for(const o of others){ const r=o.getBoundingClientRect();
    if(e.clientY < r.top+r.height/2){ target=o; break; } }
  if(target){ if(me.nextElementSibling!==target) nav.insertBefore(me, target); }
  else if(nav.lastElementChild!==me) nav.appendChild(me);
  // keep the lifted tab in view in a long, scrolling menu
  const dr=$("#drawer"), drr=dr.getBoundingClientRect();
  if(e.clientY < drr.top+40) dr.scrollTop -= 12; else if(e.clientY > drr.bottom-40) dr.scrollTop += 12;
});
$("#tabs").addEventListener("pointerup", ()=>endTabDrag(true));
$("#tabs").addEventListener("pointercancel", ()=>endTabDrag(true));
$("#tabs").addEventListener("contextmenu", e=>{ if(e.target.closest("button[data-v]")) e.preventDefault(); });
$("#tabs").addEventListener("touchmove", e=>{ if(tabDrag.active) e.preventDefault(); }, {passive:false});
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && tabDrag.active) endTabDrag(true); });
$("#q").addEventListener("input", e=>{
  // a browser's password autofill can drop the sign-in email in here without Mike touching it: ignore that
  if(document.activeElement!==e.target){ e.target.value=""; $("#searchres").hidden=true; return; }
  runSearch(e.target.value);
});
document.addEventListener("click", e=>{
  const f=e.target.closest("[data-asf]"); if(f){ asFilter=f.dataset.asf; renderAssignments(); return; }
  const ed=e.target.closest("[data-aed]"); if(ed){ const a=assignments.find(x=>x.id===ed.dataset.aed); if(a){ openAsForm(a); $("#as-form").scrollIntoView({block:"nearest"}); } return; }
});
$("#as-course").addEventListener("change", e=>{ asCourse=e.target.value; renderAssignments(); });
$("#as-addbtn").addEventListener("click", ()=>openAsForm(null));
$("#af-cancel").addEventListener("click", ()=>{ $("#as-form").hidden=true; asEditing=null; });
$("#as-export").addEventListener("click", async ()=>{
  const btn=$("#as-export"); const label=btn.textContent;
  try{
    const dl = await (window.claude?.use ? window.claude.use("downloads") : Promise.resolve(null));
    if(!dl){ btn.textContent="Export unavailable here"; setTimeout(()=>btn.textContent=label,3000); return; }
    btn.textContent="Preparing…";
    if(!window.XLSX){ await new Promise((ok,bad)=>{ const sc=document.createElement("script"); sc.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; sc.onload=ok; sc.onerror=bad; document.head.appendChild(sc); }); }
    const st=asStats();
    const aoa=[["ASSIGNMENT DASHBOARD"],["TODAY",TODAY],["TOTAL ASSIGNMENTS",st.total],["NOT STARTED",st.notStarted],["STARTED",st.started],["DONE",st.done],
      ["PERCENT COMPLETE",Math.round(st.pct*1000)/10+"%"],["OVERDUE",st.overdue],["DUE TODAY",st.today],["DUE IN NEXT 7 DAYS",st.week],["NEXT DUE DATE",st.nextDue||""],[],
      ["CLASS","ASSIGNMENT NAME","DUE DATE","DAYS LEFT","STARTED","DONE","DETAILS","OFFICE HOURS","TYPE","EST. HOURS","STATUS"]];
    [...assignments].sort((x,y)=>(x.due||"9999").localeCompare(y.due||"9999")).forEach(a=>{
      const d=a.due?dayDiff(TODAY,a.due):"";
      aoa.push([a.course||"",a.name||"",a.due||"",a.done?"Done":d,a.started?"Yes":"No",a.done?"Yes":"No",a.details||"",a.office||"",a.type||"",a.hours??"",isDropped(a)?"Dropped":""]);
    });
    const ws=XLSX.utils.aoa_to_sheet(aoa); ws["!cols"]=[{wch:14},{wch:48},{wch:12},{wch:10},{wch:9},{wch:7},{wch:40},{wch:26},{wch:11},{wch:10},{wch:9}];
    const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,"Assignment");
    const buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});
    await dl.save({filename:`School Assignments ${TODAY}.xlsx`, data:new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})});
    btn.textContent=label;
  }catch(err){ btn.textContent = err && err.code==="declined" ? label : "Export failed — try again"; setTimeout(()=>btn.textContent=label,3000); }
});
$("#af-course").addEventListener("change", e=>{ $("#af-newcourse-wrap").hidden = e.target.value!=="__new"; });

document.addEventListener("click", e=>{
  const tp=e.target.closest("[data-topic]");
  if(tp){ const t=tp.dataset.topic; activeTopic=(t&&t!==activeTopic)?t:null; if(activeTopic) activeNode=null;
    renderStories(); renderKnowledge(); return; }
  const nd=e.target.closest("[data-node]");
  if(nd){ const n=nd.dataset.node; activeNode=(n&&n!==activeNode)?n:null; if(activeNode) activeTopic=null;
    renderStories(); renderKnowledge(); return; }
  const sr=e.target.closest("[data-src]");
  if(sr){ const p=sr.dataset.src; activeSource=(p&&p!==activeSource)?p:null; renderStories(); renderKnowledge(); return; }
  const au=e.target.closest("[data-author]");
  if(au){ const a=au.dataset.author; activeAuthor=(a&&a!==activeAuthor)?a:null; renderThemes(); return; }
  if(e.target.id==="clear-know"){ activeTopic=null; activeNode=null; renderStories(); renderKnowledge(); }
});
document.addEventListener("keydown", e=>{
  if(e.key==="Enter"||e.key===" "){
    const c=e.target.closest("[data-topic],[data-author],[data-src],[data-node],[data-calocc],[data-calfree],[data-miniopen]");
    if(c && c.tagName!=="BUTTON"){ e.preventDefault(); c.click(); }
  }
});

/* ============================================================
   render all
   ============================================================ */
function renderAll(){
  $("#clock").textContent = new Intl.DateTimeFormat("en-US",{timeZone:TZ,weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date()) + " ET";
  renderHero(); renderStoic(); renderThemes(); renderStats(); renderTimeline();
  renderPlan(); renderTodayWork(); renderReminders(); renderMarkets(); renderEquities(); renderBrief();
  renderAssignments(); renderStories(); renderKnowledge(); renderInbox(); renderBioToday(); renderHabits(); renderBooks(); renderStatus();
  renderAhead();
  renderAlerts();
}
renderAll();
try{ const v=localStorage.getItem("pos.view"); if(v && document.getElementById("v-"+v)) show(v); }catch(e){}
setInterval(()=>{ renderAll(); }, 5*60*1000);

/* ============================================================
   storage — identical collections, paths and shapes as before
   ============================================================ */

/* Live subscriptions that recover: a listener that dies (bridge hiccup, rate limit)
   is re-opened with backoff, and the page says so instead of silently showing stale data. */
const liveErr = new Set();
function renderLiveErr(){
  const el=$("#livewarn"); if(!el) return;
  el.hidden = !liveErr.size;
  if(liveErr.size) el.innerHTML = `<b>Some live data didn't load</b>Reconnecting automatically (${[...liveErr].map(esc).join(", ")}). If this stays, refresh the page.`;
}
function live(mk, name, fn){
  let tries=0;
  const start=()=>{
    let dead=false;
    try{
      mk().onSnapshot(s=>{ if(dead) return; tries=0; if(liveErr.delete(name)) renderLiveErr(); fn(s); },
        err=>{ dead=true; liveErr.add(name); renderLiveErr();
          const code=err&&err.code; if(code==="revoked"||code==="invalid_argument"||code==="invalid-argument") return;
          /* out of the daily database quota: retrying only burns more reads, so wait 20 minutes */
          if(code==="resource-exhausted"){ setTimeout(start, 20*60*1000); return; }
          tries++; setTimeout(start, Math.min(60000, 2000*2**Math.min(tries,5)) + Math.random()*1500); });
    }catch(e){ liveErr.add(name); renderLiveErr(); tries++; setTimeout(start, Math.min(60000, 2000*2**Math.min(tries,5))); }
  };
  start();
}
/* AURA fixes "today" when it loads. If the page is left open past midnight, or comes back
   after a long sleep (a phone home-screen app), reload it so dates and live data are fresh. */
let hiddenAt=0;
document.addEventListener("visibilitychange", ()=>{
  if(document.hidden){ hiddenAt=Date.now(); return; }
  if(todayISO()!==TODAY || (hiddenAt && Date.now()-hiddenAt > 20*60*1000)) location.reload();
});
setInterval(()=>{ if(!document.hidden && todayISO()!==TODAY) location.reload(); }, 60*1000);
(async () => {
  loadFileBrief();
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) loadFileBrief(); });
  DB = await (window.claude?.use ? window.claude.use("db") : Promise.resolve(null));
  if(!DB){ $("#nodata").hidden = false; $("#inbox-note").textContent = "Storage unavailable in this view — new items can't be saved right now."; renderStatus(); return; }
  const sortInbox = a => a.sort((x,y)=>(y.added||"").localeCompare(x.added||""));

  live(()=>DB.collection("stories"), "stories", s=>{
    stories = s.docs.map(d=>({id:d.id, ...d.data()}));
    renderStories(); renderKnowledge(); renderBrief(); renderStatus();
  }, ()=>{});

  live(()=>DB.collection("inbox"), "inbox", s=>{
    inbox = sortInbox(s.docs.map(d=>({id:d.id, ...d.data()})));
    renderInbox(); renderReminders();
  }, ()=>{});

  live(()=>DB.collection("assignments"), "assignments", s=>{
    assignments = s.docs.map(d=>({id:d.id, ...d.data()}));
    renderAssignments(); renderTodayWork(); renderStats(); renderHero(); renderStatus(); renderAhead();
  }, ()=>{});

  live(()=>DB.collection("quotes"), "quotes", s=>{
    quotes = s.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
    renderStoic(); renderThemes(); renderStatus();
  }, ()=>{});

  live(()=>DB.doc("state/brief"), "state/brief", s=>{
    brief = s.exists ? s.data() : null; renderPlan(); renderBrief(); renderStatus();
  }, ()=>{});

  live(()=>DB.doc("state/markets"), "state/markets", s=>{ markets = s.exists ? s.data() : null; renderMarkets(); }, ()=>{});
  live(()=>DB.collection("books"), "books", s=>{ books = s.docs.map(d=>({id:d.id, ...d.data()})); renderBooks(); }, ()=>{});
  live(()=>DB.doc("habits/biography"), "habits/biography", s=>{ bioDone = (s.exists && s.data().done) || {}; bioLoaded = true; renderBioToday(); renderHabits(); }, ()=>{});
  $("#bookform").addEventListener("submit", async e=>{
    e.preventDefault();
    const title=$("#b-title").value.trim(); if(!title) return;
    const rec={title, author:$("#b-author").value.trim()||null, finished:$("#b-date").value||null, note:$("#b-note").value.trim()||null, added:TODAY};
    try{ await DB.collection("books").add(rec); ["#b-title","#b-author","#b-date","#b-note"].forEach(k=>$(k).value=""); $("#book-note").textContent="Added."; }
    catch(err){ $("#book-note").textContent="That book didn't save. Try again in a moment."; }
  });
  const asBusy=new Set();
  document.addEventListener("click", async e=>{
    const sb=e.target.closest("[data-ast]"), db_=e.target.closest("[data-adn]");
    const b=sb||db_; if(!b || b.disabled) return;
    const id=(sb?sb.dataset.ast:db_.dataset.adn); if(asBusy.has(id)) return;
    const a=assignments.find(x=>x.id===id); if(!a) return;
    let patch;
    if(sb) patch = a.started ? (a.done ? {started:false, done:false} : {started:false}) : {started:true};
    else patch = a.done ? {done:false} : {done:true, started:true};
    patch.updated = TODAY;
    asBusy.add(id);
    try{ await DB.doc("assignments/"+id).update(patch); }catch(err){}
    asBusy.delete(id);
  });
  $("#as-form").addEventListener("submit", async e=>{
    e.preventDefault();
    let course=$("#af-course").value; if(course==="__new") course=$("#af-newcourse").value.trim();
    const name=$("#af-name").value.trim();
    if(!name || !course){ $("#af-note").textContent="Add a class and an assignment name."; return; }
    const known=courseList().find(c=>c.code===course);
    const h=$("#af-hours").value;
    const rec={course, name, due:$("#af-due").value||null, type:$("#af-type").value, details:$("#af-details").value.trim(),
      hours: h===""?null:Number(h), office: known?known.office:"", updated:TODAY};
    try{
      if(asEditing){ await DB.doc("assignments/"+asEditing).update(rec); }
      else { await DB.collection("assignments").add({...rec, started:false, done:false, added:TODAY}); }
      $("#as-form").hidden=true; asEditing=null;
    }catch(err){ $("#af-note").textContent="That didn't save. Try again in a moment."; }
  });
  $("#af-delete").addEventListener("click", async ()=>{
    if(!asEditing) return;
    const btn=$("#af-delete");
    if(btn.dataset.confirm!=="1"){ btn.dataset.confirm="1"; btn.textContent="Tap again to delete"; setTimeout(()=>{ btn.dataset.confirm=""; btn.textContent="Delete"; },4000); return; }
    try{ await DB.doc("assignments/"+asEditing).delete(); $("#as-form").hidden=true; asEditing=null; }catch(err){ $("#af-note").textContent="That didn't delete. Try again."; }
    btn.dataset.confirm=""; btn.textContent="Delete";
  });
  let bioBusy=false;
  document.addEventListener("click", async e=>{
    const db=e.target.closest("[data-delbook]");
    if(db){ try{ await DB.doc("books/"+db.dataset.delbook).delete(); }catch(err){} return; }
    const bb=e.target.closest("[data-bio]");
    if(bb && !bb.disabled && !bioBusy){
      const w=bb.dataset.bio; const next={...bioDone};
      if(next[w]) delete next[w]; else next[w]=TODAY;
      bioBusy=true;
      try{ await DB.doc("habits/biography").set({start:BIO_START, done:next}); }catch(err){}
      bioBusy=false;
    }
  });
  /* Only the last 4 days stay live (the card shows 3); the 2-week list is fetched once, when you ask for it.
     Every open of AURA reads these, so this keeps the free database quota safe. */
  live(()=>DB.collection("alerts").where("firstSeen", ">=", addDays(TODAY,-4)), "alerts", s=>{ alertsRecent = s.docs.map(d=>({id:d.id, ...d.data()})); mergeAlerts(); }, ()=>{});
  live(()=>DB.doc("state/alertfeeds"), "state/alertfeeds", s=>{ alertFeeds = s.exists && Array.isArray(s.data().feeds) ? s.data().feeds : []; renderAlerts(); }, ()=>{});
  const saveFeeds = feeds => DB.doc("state/alertfeeds").set({feeds, updated:TODAY});
  $("#alerts-add").addEventListener("submit", async e=>{
    e.preventDefault();
    const topic=$("#al-topic").value.trim(), url=$("#al-url").value.trim(), note=$("#alerts-note");
    if(!/^https:\/\/www\.google\.com\/alerts\/feeds\/\d+\/\d+/.test(url)){ note.textContent="That doesn't look like a Google Alerts RSS link (https://www.google.com/alerts/feeds/…)."; return; }
    if(alertFeeds.some(f=>f.url===url)){ note.textContent="That feed is already added."; return; }
    try{ await saveFeeds([...alertFeeds, {topic:topic||"Alert", url, added:TODAY}]); $("#al-topic").value=""; $("#al-url").value=""; note.textContent="Added. It'll be read at tomorrow's 7:17 AM run."; }
    catch(err){ note.textContent="That didn't save. Try again in a moment."; }
  });
  $("#alerts-feeds").addEventListener("click", async e=>{
    const b=e.target.closest("[data-alrm]"); if(!b) return;
    if(b.dataset.confirm!=="1"){ b.dataset.confirm="1"; b.textContent="Tap again"; return; }
    try{ await saveFeeds(alertFeeds.filter((_,i)=>i!==+b.dataset.alrm)); }catch(err){}
  });
  $("#alerts-more").addEventListener("click", ()=>{ alertsAll=!alertsAll; renderAlerts();
    if(alertsAll && !alertsOldLoaded){ alertsOldLoaded=true;
      DB.collection("alerts").where("firstSeen", ">=", addDays(TODAY,-15)).get().then(s=>{ alertsOld = s.docs.map(d=>({id:d.id, ...d.data()})); mergeAlerts(); }, ()=>{ alertsOldLoaded=false; }); } });
  live(()=>DB.doc("prefs/tabs"), "prefs/tabs", s=>{
    if(tabDrag.active || !s.exists) return;
    const o = s.data().order; applyTabOrder(o);
    try{ localStorage.setItem("pos.tabs", JSON.stringify(o)); }catch(e){}
  }, ()=>{});
  live(()=>DB.doc("state/equities"), "state/equities", s=>{ equities = s.exists ? s.data() : null; renderEquities(); renderMarkets(); }, ()=>{});
  const calRefresh = ()=>{ renderAhead(); renderTimeline(); renderStats(); renderHero(); };
  live(()=>DB.collection("events"), "events", s=>{ events = s.docs.map(d=>({id:d.id, ...d.data()})); calRefresh(); }, ()=>{});
  live(()=>DB.doc("caledits/main"), "caledits/main", s=>{ const d = s.exists ? s.data() : {}; caledits = {days:d.days||{}, from:d.from||{}}; calRefresh(); }, ()=>{});

  live(()=>DB.doc("state/meta"), "state/meta", s=>{
    meta = s.exists ? s.data() : {}; renderStatus(); renderAssignments(); renderTodayWork(); renderStats();
  }, ()=>{});

  $("#addform").addEventListener("submit", async e=>{
    e.preventDefault();
    const text=$("#i-text").value.trim(); if(!text) return;
    const repeat=$("#i-repeat").value||null;
    const date=$("#i-date").value || (repeat ? TODAY : null);
    const rec={text, kind:$("#i-kind").value, date, done:false, added:TODAY};
    if(repeat){ rec.repeat=repeat; if(repeat==="monthly") rec.day=Number(date.slice(8)); }
    $("#i-text").value=""; $("#i-date").value=""; $("#i-repeat").value="";
    try{ await DB.collection("inbox").add(rec); }
    catch(err){ $("#inbox-note").textContent = err && err.code==="quota_exceeded"
      ? "The inbox is full. Delete some old items and try again." : "That didn't save. Try again in a moment."; }
  });
  $("#remform").addEventListener("submit", async e=>{
    e.preventDefault();
    const text=$("#r-text").value.trim(); if(!text) return;
    const rec={text, kind:"reminder", date:$("#r-date").value||null, done:false, added:TODAY};
    $("#r-text").value=""; $("#r-date").value="";
    try{ await DB.collection("inbox").add(rec); }catch(err){ $("#inbox-note").textContent="That reminder didn't save. Try again in a moment."; }
  });
  document.addEventListener("click", async e=>{
    const b=e.target.closest("[data-done]");
    if(b){ try{ await completeItem(b.dataset.done, true); }catch(err){} }
    const nr=e.target.closest("[data-norep]");
    if(nr){ try{ await DB.doc("inbox/"+nr.dataset.norep).update({repeat:null}); }catch(err){} }
  });
  document.addEventListener("change", async e=>{
    const item=e.target.closest(".item");
    if(item && e.target.type==="checkbox"){ try{ await completeItem(item.dataset.id, e.target.checked); }catch(err){} }
  });
  document.addEventListener("click", async e=>{
    const del=e.target.closest("[data-del]");
    if(del){ try{ await DB.doc("inbox/"+del.dataset.del).delete(); }catch(err){} }
  });
})();
