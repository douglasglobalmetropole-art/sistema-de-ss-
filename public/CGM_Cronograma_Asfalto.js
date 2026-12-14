/**
 * CGM — Cronograma de Asfalto
 * Extraído das regras do Sistema de Medição (versão 510), 08/12/2026.
 * Uso: CGMCronogramaAsfalto.gerar(lista, opcoes), no navegador;
 *      require('./CGM_Cronograma_Asfalto.js').gerar(lista, opcoes), no Node.
 * Somente calcula. Não acessa banco, rede, SISCOM ou localStorage.
 * A ordem dos bairros é a configuração do sistema existente, não uma rota GPS.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CGMCronogramaAsfalto=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const ROUTE_NEIGHBORHOODS={"CARIACICA": ["Jardim América", "Vasco da Gama", "Vera Cruz", "Alto Lage", "Itaquari", "Expedito", "Bela Aurora", "Boa Sorte", "São Conrado", "Vale Esperança", "São Francisco", "Cruzeiro do Sul", "Rosa da Penha", "Vila Palestina", "Morada de Santa Fé", "Santa Paula", "Itapemirim", "Campo Belo", "Jardim Campo Grande", "Campo Grande", "Maracanã", "Sotelândia", "Vista Mar", "Bandeirantes", "Valparaíso", "Vila Isabel", "São Benedito", "Castelo Branco", "Bela Vista", "Santa Catarina", "Jardim Botânico", "Caçaroca", "Vista Linda", "Alzira Ramos", "Jardim de Alah", "Rio Marinho", "Nelson Ramos", "Itanguá", "Nova Brasília", "Nova Valverde", "Itacibá", "Oriente", "Tucum", "Santana", "Porto de Santana", "Porto Novo", "Presidente Médici", "Aparecida", "Retiro Saudoso", "Graúna", "Flexal I", "Flexal II", "Santa Rosa", "Vila Prudêncio", "Nova Canaã", "Novo Jardim", "Parque Tabajara", "Mata da Praia", "Modelo", "Morada Feliz", "Vila Oásis", "São Silvestre", "Vila Bandeirantes", "Frincasa", "Vila Petrônio", "Del Porto", "Nova Rosa da Penha", "Nova Rosa da Penha I", "Nova Rosa da Penha II", "Morrinhos", "Nova Esperança", "São João Batista", "Vila Progresso", "Vila Progresso I", "Vila Progresso II", "Porto de Cariacica", "Santa Luzia", "Porto Belo I", "Porto Belo II", "Bubu", "Campo Verde", "Santo Antônio", "Planeta", "Parque Nacional", "Cariacica Sede", "Vila Merlo", "Prolar", "Alice Coutinho", "Antônio Ferreira Borges", "Cangaíba", "Chácaras União", "Formate", "Foz do Rio Bubu", "Piranema", "Flor de Piranema", "Novo Horizonte", "Operário", "Novo Brasil", "Vale dos Reis", "Vista Dourada", "Mucuri", "Vila Independência", "Vila Capixaba", "Campina Grande", "Nova Campo Grande", "Serra do Anil", "São Gonçalo", "São Geraldo", "São Geraldo II", "Alto Boa Vista", "Dom Bosco"], "VIANA": ["Marcílio de Noronha", "Primavera", "Universal", "Morada Bethânia", "Vila Bethânia", "Nova Bethânia", "Canaã", "Caxias do Sul", "Arlindo Villaschi", "Campo Verde", "Areinha", "Parque Industrial", "Industrial", "Soteco", "Vale do Sol", "Ipanema", "Ribeira", "Bom Pastor", "Boa Esperança", "Centro", "Vila Nova", "Jucu", "Araçatiba", "Tanque", "Jucu", "Perobas", "Formate", "Baía Nova", "Santo Agostinho", "Soteco", "Nova Viana", "Vila Independência"], "VILA VELHA": ["Cobi de Baixo", "Cobi de Cima", "Cobilândia", "Jardim Marilândia", "Jardim do Vale", "Industrial", "Alecrim", "Alvorada", "Santa Rita", "São Torquato", "Paul", "Argolas", "Chácara do Conde", "Ilha das Flores", "Ilha da Conceição", "Pedra dos Búzios", "Planalto", "Primeiro de Maio", "Sagrada Família", "Vila Batista", "Vila Garrido", "Zumbi dos Palmares", "Aribiri", "Ataide", "Cavalieri", "Dom João Batista", "Garoto", "Glória", "Jaburuna", "Olaria", "Centro", "Ilha dos Ayres", "Cristóvão Colombo", "Divino Espírito Santo", "Soteco", "Nossa Senhora da Penha", "Vista da Penha", "Praia da Costa", "Itapuã", "Coqueiral de Itaparica", "Praia de Itaparica", "Jockey de Itaparica", "Praia das Gaivotas", "Residencial Itaparica", "Cocal", "Novo México", "Ilha dos Bentos", "Jardim Guadalajara", "Jardim Colorado", "Jardim Asteca", "Santa Mônica Popular", "Boa Vista I", "Boa Vista II", "Guaranhuns", "Jardim Guaranhuns", "Darly Santos", "Vale Encantado", "Rio Marinho", "Nova América", "Interlagos", "Jabaeté", "João Goulart", "Terra Vermelha", "Normília da Cunha", "Morada da Barra", "Ulisses Guimarães", "Barramares", "São Conrado", "Cidade da Barra", "Brisamar", "Portal da Barra", "Pontal das Garças", "Morada do Sol", "Morro da Lagoa", "Nova Ponta da Fruta", "Ponta da Fruta", "Balneário Ponta da Fruta", "Retiro do Congo", "Xuri"], "GUARAPARI": ["Recanto da Sereia", "Village do Sol", "Setiba", "Una", "Pontal de Santa Mônica", "Santa Mônica", "Parque Santa Mônica", "Elza Nader", "Paturá", "Perocão", "Jabaraí", "Village da Praia", "Aeroporto", "Praia do Morro", "Muquiçaba", "Itapebussu", "Nossa Senhora da Conceição", "Adalberto Simão Nader", "Santa Margarida", "São Judas Tadeu", "Sol Nascente", "São Gabriel", "Jardim Santa Rosa", "Kubitschek", "Bela Vista", "Jardim Bela Vista", "Camurugi", "Coroado", "Olaria", "Centro", "Ipiranga", "Concha d'Ostra", "Praia do Riacho", "Nova Guarapari", "Enseada Azul", "Meaípe", "Condados", "Porto Grande", "Belo Horizonte", "Iguape", "Baía Nova", "Buenos Aires", "Lameirão", "Várzea Nova", "Reta Grande", "Samambaia", "Taquara de Reino", "Amarelos", "Andana", "Jaboticaba", "Lagoa Dourada", "Maxinda", "Palmeiras", "Fátima Cidade Jardim", "Jardim Guarapari", "Lagoa Funda", "Portal", "São José"], "ANCHIETA": ["Ubu", "Parati", "Mãe-Bá", "Recanto do Sol", "Belo Horizonte", "Chapada do A", "Monteiro", "Inhaúma", "Iriri", "Santa Helena", "Ponta dos Castelhanos", "Praia do Coqueiro", "Guanabara", "Vila Samarco", "Centro", "Porto de Cima", "Alvorada", "Dom Helvécio", "João XXIII", "Justiça", "Cantagalo", "Jabaquara", "Alto Pongal", "Baixo Pongal", "São Mateus", "Dois Irmãos", "Goembê", "Itaperoroma", "Emboacica", "Oliveira", "Simpatia", "Subaia", "Córrego da Prata", "São Lourenço", "Cabeça Quebrada"], "PIÚMA": ["Monte Aghá", "Itaputanga", "Portinho", "Acaiaca", "Jardim Maily", "Centro", "Niterói", "Piuminas", "Jardim D'Água", "Nova Esperança", "Lago Azul", "União", "Céu Azul", "Scherrer", "Nossa Senhora da Penha", "Bairro das Flores", "Jardim Mayli", "Santa Rita", "São João de Ibitiba", "Praia Doce", "Ponte de Itabapoana"]};
const ROUTE_META={"CARIACICA": {"Jardim América": {"ordem": 1, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vasco da Gama"}, "Vasco da Gama": {"ordem": 2, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vera Cruz"}, "Vera Cruz": {"ordem": 3, "grupo": "Eixo Jardim América / Vitória", "proximo": "Alto Lage"}, "Alto Lage": {"ordem": 4, "grupo": "Eixo Jardim América / Vitória", "proximo": "Itaquari"}, "Itaquari": {"ordem": 5, "grupo": "Eixo Jardim América / Vitória", "proximo": "Expedito"}, "Expedito": {"ordem": 6, "grupo": "Eixo Jardim América / Vitória", "proximo": "Bela Aurora"}, "Bela Aurora": {"ordem": 7, "grupo": "Eixo Jardim América / Vitória", "proximo": "Boa Sorte"}, "Boa Sorte": {"ordem": 8, "grupo": "Eixo Jardim América / Vitória", "proximo": "São Conrado"}, "São Conrado": {"ordem": 9, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vale Esperança"}, "Vale Esperança": {"ordem": 10, "grupo": "Eixo Jardim América / Vitória", "proximo": "São Francisco"}, "São Francisco": {"ordem": 11, "grupo": "Eixo Jardim América / Vitória", "proximo": "Cruzeiro do Sul"}, "Cruzeiro do Sul": {"ordem": 12, "grupo": "Eixo Jardim América / Vitória", "proximo": "Rosa da Penha"}, "Rosa da Penha": {"ordem": 13, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vila Palestina"}, "Vila Palestina": {"ordem": 14, "grupo": "Eixo Jardim América / Vitória", "proximo": "Morada de Santa Fé"}, "Morada de Santa Fé": {"ordem": 15, "grupo": "Eixo Jardim América / Vitória", "proximo": "Santa Paula"}, "Santa Paula": {"ordem": 16, "grupo": "Eixo Jardim América / Vitória", "proximo": "Itapemirim"}, "Itapemirim": {"ordem": 17, "grupo": "Eixo Jardim América / Vitória", "proximo": "Campo Belo"}, "Campo Belo": {"ordem": 18, "grupo": "Eixo Jardim América / Vitória", "proximo": "Jardim Campo Grande"}, "Jardim Campo Grande": {"ordem": 19, "grupo": "Eixo Jardim América / Vitória", "proximo": "Campo Grande"}, "Campo Grande": {"ordem": 20, "grupo": "Eixo Jardim América / Vitória", "proximo": "Maracanã"}, "Maracanã": {"ordem": 21, "grupo": "Eixo Jardim América / Vitória", "proximo": "Sotelândia"}, "Sotelândia": {"ordem": 22, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vista Mar"}, "Vista Mar": {"ordem": 23, "grupo": "Eixo Jardim América / Vitória", "proximo": "Bandeirantes"}, "Bandeirantes": {"ordem": 24, "grupo": "Eixo Jardim América / Vitória", "proximo": "Valparaíso"}, "Valparaíso": {"ordem": 25, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vila Isabel"}, "Vila Isabel": {"ordem": 26, "grupo": "Eixo Jardim América / Vitória", "proximo": "São Benedito"}, "São Benedito": {"ordem": 27, "grupo": "Eixo Jardim América / Vitória", "proximo": "Castelo Branco"}, "Castelo Branco": {"ordem": 28, "grupo": "Eixo Jardim América / Vitória", "proximo": "Bela Vista"}, "Bela Vista": {"ordem": 29, "grupo": "Eixo Jardim América / Vitória", "proximo": "Santa Catarina"}, "Santa Catarina": {"ordem": 30, "grupo": "Eixo Jardim América / Vitória", "proximo": "Jardim Botânico"}, "Jardim Botânico": {"ordem": 31, "grupo": "Eixo Jardim América / Vitória", "proximo": "Caçaroca"}, "Caçaroca": {"ordem": 32, "grupo": "Eixo Jardim América / Vitória", "proximo": "Vista Linda"}, "Vista Linda": {"ordem": 33, "grupo": "Eixo Jardim América / Vitória", "proximo": "Alzira Ramos"}, "Alzira Ramos": {"ordem": 34, "grupo": "Eixo Jardim América / Vitória", "proximo": "Jardim de Alah"}, "Jardim de Alah": {"ordem": 35, "grupo": "Eixo Jardim América / Vitória", "proximo": "Rio Marinho"}, "Rio Marinho": {"ordem": 36, "grupo": "Eixo Jardim América / Vitória", "proximo": "Nelson Ramos"}, "Nelson Ramos": {"ordem": 37, "grupo": "Eixo Jardim América / Vitória", "proximo": "Itanguá"}, "Itanguá": {"ordem": 38, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Nova Brasília"}, "Nova Brasília": {"ordem": 39, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Nova Valverde"}, "Nova Valverde": {"ordem": 40, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Itacibá"}, "Itacibá": {"ordem": 41, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Oriente"}, "Oriente": {"ordem": 42, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Tucum"}, "Tucum": {"ordem": 43, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Santana"}, "Santana": {"ordem": 44, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Porto de Santana"}, "Porto de Santana": {"ordem": 45, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Porto Novo"}, "Porto Novo": {"ordem": 46, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Presidente Médici"}, "Presidente Médici": {"ordem": 47, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Aparecida"}, "Aparecida": {"ordem": 48, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Retiro Saudoso"}, "Retiro Saudoso": {"ordem": 49, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Graúna"}, "Graúna": {"ordem": 50, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Flexal I"}, "Flexal I": {"ordem": 51, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Flexal II"}, "Flexal II": {"ordem": 52, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Santa Rosa"}, "Santa Rosa": {"ordem": 53, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Vila Prudêncio"}, "Vila Prudêncio": {"ordem": 54, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Nova Canaã"}, "Nova Canaã": {"ordem": 55, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Novo Jardim"}, "Novo Jardim": {"ordem": 56, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Parque Tabajara"}, "Parque Tabajara": {"ordem": 57, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Mata da Praia"}, "Mata da Praia": {"ordem": 58, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Modelo"}, "Modelo": {"ordem": 59, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Morada Feliz"}, "Morada Feliz": {"ordem": 60, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Vila Oásis"}, "Vila Oásis": {"ordem": 61, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "São Silvestre"}, "São Silvestre": {"ordem": 62, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Vila Bandeirantes"}, "Vila Bandeirantes": {"ordem": 63, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Frincasa"}, "Frincasa": {"ordem": 64, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Vila Petrônio"}, "Vila Petrônio": {"ordem": 65, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Del Porto"}, "Del Porto": {"ordem": 66, "grupo": "Eixo Itacibá / Porto de Santana", "proximo": "Nova Rosa da Penha"}, "Nova Rosa da Penha": {"ordem": 67, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Nova Rosa da Penha I"}, "Nova Rosa da Penha I": {"ordem": 68, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Nova Rosa da Penha II"}, "Nova Rosa da Penha II": {"ordem": 69, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Morrinhos"}, "Morrinhos": {"ordem": 70, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Nova Esperança"}, "Nova Esperança": {"ordem": 71, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "São João Batista"}, "São João Batista": {"ordem": 72, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Vila Progresso"}, "Vila Progresso": {"ordem": 73, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Vila Progresso I"}, "Vila Progresso I": {"ordem": 74, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Vila Progresso II"}, "Vila Progresso II": {"ordem": 75, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Porto de Cariacica"}, "Porto de Cariacica": {"ordem": 76, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Santa Luzia"}, "Santa Luzia": {"ordem": 77, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Porto Belo I"}, "Porto Belo I": {"ordem": 78, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Porto Belo II"}, "Porto Belo II": {"ordem": 79, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Bubu"}, "Bubu": {"ordem": 80, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Campo Verde"}, "Campo Verde": {"ordem": 81, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Santo Antônio"}, "Santo Antônio": {"ordem": 82, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Planeta"}, "Planeta": {"ordem": 83, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Parque Nacional"}, "Parque Nacional": {"ordem": 84, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Cariacica Sede"}, "Cariacica Sede": {"ordem": 85, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Vila Merlo"}, "Vila Merlo": {"ordem": 86, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Prolar"}, "Prolar": {"ordem": 87, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Alice Coutinho"}, "Alice Coutinho": {"ordem": 88, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Antônio Ferreira Borges"}, "Antônio Ferreira Borges": {"ordem": 89, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Cangaíba"}, "Cangaíba": {"ordem": 90, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Chácaras União"}, "Chácaras União": {"ordem": 91, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Formate"}, "Formate": {"ordem": 92, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Foz do Rio Bubu"}, "Foz do Rio Bubu": {"ordem": 93, "grupo": "Eixo Nova Rosa / Cariacica Sede", "proximo": "Piranema"}, "Piranema": {"ordem": 94, "grupo": "Eixo Piranema / Sul", "proximo": "Flor de Piranema"}, "Flor de Piranema": {"ordem": 95, "grupo": "Eixo Piranema / Sul", "proximo": "Novo Horizonte"}, "Novo Horizonte": {"ordem": 96, "grupo": "Eixo Piranema / Sul", "proximo": "Operário"}, "Operário": {"ordem": 97, "grupo": "Eixo Piranema / Sul", "proximo": "Novo Brasil"}, "Novo Brasil": {"ordem": 98, "grupo": "Eixo Piranema / Sul", "proximo": "Vale dos Reis"}, "Vale dos Reis": {"ordem": 99, "grupo": "Eixo Piranema / Sul", "proximo": "Vista Dourada"}, "Vista Dourada": {"ordem": 100, "grupo": "Eixo Piranema / Sul", "proximo": "Mucuri"}, "Mucuri": {"ordem": 101, "grupo": "Eixo Piranema / Sul", "proximo": "Vila Independência"}, "Vila Independência": {"ordem": 102, "grupo": "Eixo Piranema / Sul", "proximo": "Vila Capixaba"}, "Vila Capixaba": {"ordem": 103, "grupo": "Eixo Piranema / Sul", "proximo": "Campina Grande"}, "Campina Grande": {"ordem": 104, "grupo": "Eixo Piranema / Sul", "proximo": "Nova Campo Grande"}, "Nova Campo Grande": {"ordem": 105, "grupo": "Eixo Piranema / Sul", "proximo": "Serra do Anil"}, "Serra do Anil": {"ordem": 106, "grupo": "Eixo Piranema / Sul", "proximo": "São Gonçalo"}, "São Gonçalo": {"ordem": 107, "grupo": "Eixo Piranema / Sul", "proximo": "São Geraldo"}, "São Geraldo": {"ordem": 108, "grupo": "Eixo Piranema / Sul", "proximo": "São Geraldo II"}, "São Geraldo II": {"ordem": 109, "grupo": "Eixo Piranema / Sul", "proximo": "Alto Boa Vista"}, "Alto Boa Vista": {"ordem": 110, "grupo": "Eixo Piranema / Sul", "proximo": "Dom Bosco"}, "Dom Bosco": {"ordem": 111, "grupo": "Eixo Piranema / Sul", "proximo": ""}}, "VIANA": {"Marcílio de Noronha": {"ordem": 1, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Primavera"}, "Primavera": {"ordem": 2, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Universal"}, "Universal": {"ordem": 3, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Morada Bethânia"}, "Morada Bethânia": {"ordem": 4, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Vila Bethânia"}, "Vila Bethânia": {"ordem": 5, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Nova Bethânia"}, "Nova Bethânia": {"ordem": 6, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Canaã"}, "Canaã": {"ordem": 7, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Caxias do Sul"}, "Caxias do Sul": {"ordem": 8, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Arlindo Villaschi"}, "Arlindo Villaschi": {"ordem": 9, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Campo Verde"}, "Campo Verde": {"ordem": 10, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Areinha"}, "Areinha": {"ordem": 11, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Parque Industrial"}, "Parque Industrial": {"ordem": 12, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Industrial"}, "Industrial": {"ordem": 13, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Soteco"}, "Soteco": {"ordem": 30, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Vale do Sol"}, "Vale do Sol": {"ordem": 15, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Ipanema"}, "Ipanema": {"ordem": 16, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Ribeira"}, "Ribeira": {"ordem": 17, "grupo": "Grande Marcílio / divisa Cariacica", "proximo": "Bom Pastor"}, "Bom Pastor": {"ordem": 18, "grupo": "Centro / interior", "proximo": "Boa Esperança"}, "Boa Esperança": {"ordem": 19, "grupo": "Centro / interior", "proximo": "Centro"}, "Centro": {"ordem": 20, "grupo": "Centro / interior", "proximo": "Vila Nova"}, "Vila Nova": {"ordem": 21, "grupo": "Centro / interior", "proximo": "Jucu"}, "Jucu": {"ordem": 25, "grupo": "Centro / interior", "proximo": "Araçatiba"}, "Araçatiba": {"ordem": 23, "grupo": "Centro / interior", "proximo": "Tanque"}, "Tanque": {"ordem": 24, "grupo": "Centro / interior", "proximo": "Jucu"}, "Perobas": {"ordem": 26, "grupo": "Centro / interior", "proximo": "Formate"}, "Formate": {"ordem": 27, "grupo": "Centro / interior", "proximo": "Baía Nova"}, "Baía Nova": {"ordem": 28, "grupo": "Centro / interior", "proximo": "Santo Agostinho"}, "Santo Agostinho": {"ordem": 29, "grupo": "Centro / interior", "proximo": "Soteco"}, "Nova Viana": {"ordem": 31, "grupo": "Centro / interior", "proximo": "Vila Independência"}, "Vila Independência": {"ordem": 32, "grupo": "Centro / interior", "proximo": ""}}, "VILA VELHA": {"Cobi de Baixo": {"ordem": 1, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Cobi de Cima"}, "Cobi de Cima": {"ordem": 2, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Cobilândia"}, "Cobilândia": {"ordem": 3, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Jardim Marilândia"}, "Jardim Marilândia": {"ordem": 4, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Jardim do Vale"}, "Jardim do Vale": {"ordem": 5, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Industrial"}, "Industrial": {"ordem": 6, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Alecrim"}, "Alecrim": {"ordem": 7, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Alvorada"}, "Alvorada": {"ordem": 8, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Santa Rita"}, "Santa Rita": {"ordem": 9, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "São Torquato"}, "São Torquato": {"ordem": 10, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Paul"}, "Paul": {"ordem": 11, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Argolas"}, "Argolas": {"ordem": 12, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Chácara do Conde"}, "Chácara do Conde": {"ordem": 13, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Ilha das Flores"}, "Ilha das Flores": {"ordem": 14, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Ilha da Conceição"}, "Ilha da Conceição": {"ordem": 15, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Pedra dos Búzios"}, "Pedra dos Búzios": {"ordem": 16, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Planalto"}, "Planalto": {"ordem": 17, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Primeiro de Maio"}, "Primeiro de Maio": {"ordem": 18, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Sagrada Família"}, "Sagrada Família": {"ordem": 19, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Vila Batista"}, "Vila Batista": {"ordem": 20, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Vila Garrido"}, "Vila Garrido": {"ordem": 21, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Zumbi dos Palmares"}, "Zumbi dos Palmares": {"ordem": 22, "grupo": "Grande Cobilândia / divisa Cariacica", "proximo": "Aribiri"}, "Aribiri": {"ordem": 23, "grupo": "Glória / Centro", "proximo": "Ataide"}, "Ataide": {"ordem": 24, "grupo": "Glória / Centro", "proximo": "Cavalieri"}, "Cavalieri": {"ordem": 25, "grupo": "Glória / Centro", "proximo": "Dom João Batista"}, "Dom João Batista": {"ordem": 26, "grupo": "Glória / Centro", "proximo": "Garoto"}, "Garoto": {"ordem": 27, "grupo": "Glória / Centro", "proximo": "Glória"}, "Glória": {"ordem": 28, "grupo": "Glória / Centro", "proximo": "Jaburuna"}, "Jaburuna": {"ordem": 29, "grupo": "Glória / Centro", "proximo": "Olaria"}, "Olaria": {"ordem": 30, "grupo": "Glória / Centro", "proximo": "Centro"}, "Centro": {"ordem": 31, "grupo": "Glória / Centro", "proximo": "Ilha dos Ayres"}, "Ilha dos Ayres": {"ordem": 32, "grupo": "Glória / Centro", "proximo": "Cristóvão Colombo"}, "Cristóvão Colombo": {"ordem": 33, "grupo": "Glória / Centro", "proximo": "Divino Espírito Santo"}, "Divino Espírito Santo": {"ordem": 34, "grupo": "Glória / Centro", "proximo": "Soteco"}, "Soteco": {"ordem": 35, "grupo": "Glória / Centro", "proximo": "Nossa Senhora da Penha"}, "Nossa Senhora da Penha": {"ordem": 36, "grupo": "Glória / Centro", "proximo": "Vista da Penha"}, "Vista da Penha": {"ordem": 37, "grupo": "Glória / Centro", "proximo": "Praia da Costa"}, "Praia da Costa": {"ordem": 38, "grupo": "Praias centrais", "proximo": "Itapuã"}, "Itapuã": {"ordem": 39, "grupo": "Praias centrais", "proximo": "Coqueiral de Itaparica"}, "Coqueiral de Itaparica": {"ordem": 40, "grupo": "Praias centrais", "proximo": "Praia de Itaparica"}, "Praia de Itaparica": {"ordem": 41, "grupo": "Praias centrais", "proximo": "Jockey de Itaparica"}, "Jockey de Itaparica": {"ordem": 42, "grupo": "Praias centrais", "proximo": "Praia das Gaivotas"}, "Praia das Gaivotas": {"ordem": 43, "grupo": "Praias centrais", "proximo": "Residencial Itaparica"}, "Residencial Itaparica": {"ordem": 44, "grupo": "Praias centrais", "proximo": "Cocal"}, "Cocal": {"ordem": 45, "grupo": "Praias centrais", "proximo": "Novo México"}, "Novo México": {"ordem": 46, "grupo": "Praias centrais", "proximo": "Ilha dos Bentos"}, "Ilha dos Bentos": {"ordem": 47, "grupo": "Praias centrais", "proximo": "Jardim Guadalajara"}, "Jardim Guadalajara": {"ordem": 48, "grupo": "Praias centrais", "proximo": "Jardim Colorado"}, "Jardim Colorado": {"ordem": 49, "grupo": "Praias centrais", "proximo": "Jardim Asteca"}, "Jardim Asteca": {"ordem": 50, "grupo": "Praias centrais", "proximo": "Santa Mônica Popular"}, "Santa Mônica Popular": {"ordem": 51, "grupo": "Praias centrais", "proximo": "Boa Vista I"}, "Boa Vista I": {"ordem": 52, "grupo": "Praias centrais", "proximo": "Boa Vista II"}, "Boa Vista II": {"ordem": 53, "grupo": "Praias centrais", "proximo": "Guaranhuns"}, "Guaranhuns": {"ordem": 54, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Jardim Guaranhuns"}, "Jardim Guaranhuns": {"ordem": 55, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Darly Santos"}, "Darly Santos": {"ordem": 56, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Vale Encantado"}, "Vale Encantado": {"ordem": 57, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Rio Marinho"}, "Rio Marinho": {"ordem": 58, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Nova América"}, "Nova América": {"ordem": 59, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Interlagos"}, "Interlagos": {"ordem": 60, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Jabaeté"}, "Jabaeté": {"ordem": 61, "grupo": "Grande Terra Vermelha / Sul", "proximo": "João Goulart"}, "João Goulart": {"ordem": 62, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Terra Vermelha"}, "Terra Vermelha": {"ordem": 63, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Normília da Cunha"}, "Normília da Cunha": {"ordem": 64, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Morada da Barra"}, "Morada da Barra": {"ordem": 65, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Ulisses Guimarães"}, "Ulisses Guimarães": {"ordem": 66, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Barramares"}, "Barramares": {"ordem": 67, "grupo": "Grande Terra Vermelha / Sul", "proximo": "São Conrado"}, "São Conrado": {"ordem": 68, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Cidade da Barra"}, "Cidade da Barra": {"ordem": 69, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Brisamar"}, "Brisamar": {"ordem": 70, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Portal da Barra"}, "Portal da Barra": {"ordem": 71, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Pontal das Garças"}, "Pontal das Garças": {"ordem": 72, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Morada do Sol"}, "Morada do Sol": {"ordem": 73, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Morro da Lagoa"}, "Morro da Lagoa": {"ordem": 74, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Nova Ponta da Fruta"}, "Nova Ponta da Fruta": {"ordem": 75, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Ponta da Fruta"}, "Ponta da Fruta": {"ordem": 76, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Balneário Ponta da Fruta"}, "Balneário Ponta da Fruta": {"ordem": 77, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Retiro do Congo"}, "Retiro do Congo": {"ordem": 78, "grupo": "Grande Terra Vermelha / Sul", "proximo": "Xuri"}, "Xuri": {"ordem": 79, "grupo": "Grande Terra Vermelha / Sul", "proximo": ""}}, "GUARAPARI": {"Recanto da Sereia": {"ordem": 1, "grupo": "Norte / Setiba", "proximo": "Village do Sol"}, "Village do Sol": {"ordem": 2, "grupo": "Norte / Setiba", "proximo": "Setiba"}, "Setiba": {"ordem": 3, "grupo": "Norte / Setiba", "proximo": "Una"}, "Una": {"ordem": 4, "grupo": "Norte / Setiba", "proximo": "Pontal de Santa Mônica"}, "Pontal de Santa Mônica": {"ordem": 5, "grupo": "Norte / Setiba", "proximo": "Santa Mônica"}, "Santa Mônica": {"ordem": 6, "grupo": "Norte / Setiba", "proximo": "Parque Santa Mônica"}, "Parque Santa Mônica": {"ordem": 7, "grupo": "Norte / Setiba", "proximo": "Elza Nader"}, "Elza Nader": {"ordem": 8, "grupo": "Norte / Setiba", "proximo": "Paturá"}, "Paturá": {"ordem": 9, "grupo": "Norte / Setiba", "proximo": "Perocão"}, "Perocão": {"ordem": 10, "grupo": "Norte / Setiba", "proximo": "Jabaraí"}, "Jabaraí": {"ordem": 11, "grupo": "Norte / Setiba", "proximo": "Village da Praia"}, "Village da Praia": {"ordem": 12, "grupo": "Norte / Setiba", "proximo": "Aeroporto"}, "Aeroporto": {"ordem": 13, "grupo": "Norte / Setiba", "proximo": "Praia do Morro"}, "Praia do Morro": {"ordem": 14, "grupo": "Norte / Setiba", "proximo": "Muquiçaba"}, "Muquiçaba": {"ordem": 15, "grupo": "Centro expandido", "proximo": "Itapebussu"}, "Itapebussu": {"ordem": 16, "grupo": "Centro expandido", "proximo": "Nossa Senhora da Conceição"}, "Nossa Senhora da Conceição": {"ordem": 17, "grupo": "Centro expandido", "proximo": "Adalberto Simão Nader"}, "Adalberto Simão Nader": {"ordem": 18, "grupo": "Centro expandido", "proximo": "Santa Margarida"}, "Santa Margarida": {"ordem": 19, "grupo": "Centro expandido", "proximo": "São Judas Tadeu"}, "São Judas Tadeu": {"ordem": 20, "grupo": "Centro expandido", "proximo": "Sol Nascente"}, "Sol Nascente": {"ordem": 21, "grupo": "Centro expandido", "proximo": "São Gabriel"}, "São Gabriel": {"ordem": 22, "grupo": "Centro expandido", "proximo": "Jardim Santa Rosa"}, "Jardim Santa Rosa": {"ordem": 23, "grupo": "Centro expandido", "proximo": "Kubitschek"}, "Kubitschek": {"ordem": 24, "grupo": "Centro expandido", "proximo": "Bela Vista"}, "Bela Vista": {"ordem": 25, "grupo": "Centro expandido", "proximo": "Jardim Bela Vista"}, "Jardim Bela Vista": {"ordem": 26, "grupo": "Centro expandido", "proximo": "Camurugi"}, "Camurugi": {"ordem": 27, "grupo": "Centro expandido", "proximo": "Coroado"}, "Coroado": {"ordem": 28, "grupo": "Centro expandido", "proximo": "Olaria"}, "Olaria": {"ordem": 29, "grupo": "Centro expandido", "proximo": "Centro"}, "Centro": {"ordem": 30, "grupo": "Centro expandido", "proximo": "Ipiranga"}, "Ipiranga": {"ordem": 31, "grupo": "Centro expandido", "proximo": "Concha d'Ostra"}, "Concha d'Ostra": {"ordem": 32, "grupo": "Centro expandido", "proximo": "Praia do Riacho"}, "Praia do Riacho": {"ordem": 33, "grupo": "Centro expandido", "proximo": "Nova Guarapari"}, "Nova Guarapari": {"ordem": 34, "grupo": "Sul / Meaípe", "proximo": "Enseada Azul"}, "Enseada Azul": {"ordem": 35, "grupo": "Sul / Meaípe", "proximo": "Meaípe"}, "Meaípe": {"ordem": 36, "grupo": "Sul / Meaípe", "proximo": "Condados"}, "Condados": {"ordem": 37, "grupo": "Sul / Meaípe", "proximo": "Porto Grande"}, "Porto Grande": {"ordem": 38, "grupo": "Sul / Meaípe", "proximo": "Belo Horizonte"}, "Belo Horizonte": {"ordem": 39, "grupo": "Sul / Meaípe", "proximo": "Iguape"}, "Iguape": {"ordem": 40, "grupo": "Sul / Meaípe", "proximo": "Baía Nova"}, "Baía Nova": {"ordem": 41, "grupo": "Sul / Meaípe", "proximo": "Buenos Aires"}, "Buenos Aires": {"ordem": 42, "grupo": "Interior", "proximo": "Lameirão"}, "Lameirão": {"ordem": 43, "grupo": "Interior", "proximo": "Várzea Nova"}, "Várzea Nova": {"ordem": 44, "grupo": "Interior", "proximo": "Reta Grande"}, "Reta Grande": {"ordem": 45, "grupo": "Interior", "proximo": "Samambaia"}, "Samambaia": {"ordem": 46, "grupo": "Interior", "proximo": "Taquara de Reino"}, "Taquara de Reino": {"ordem": 47, "grupo": "Interior", "proximo": "Amarelos"}, "Amarelos": {"ordem": 48, "grupo": "Interior", "proximo": "Andana"}, "Andana": {"ordem": 49, "grupo": "Interior", "proximo": "Jaboticaba"}, "Jaboticaba": {"ordem": 50, "grupo": "Interior", "proximo": "Lagoa Dourada"}, "Lagoa Dourada": {"ordem": 51, "grupo": "Interior", "proximo": "Maxinda"}, "Maxinda": {"ordem": 52, "grupo": "Interior", "proximo": "Palmeiras"}, "Palmeiras": {"ordem": 53, "grupo": "Interior", "proximo": "Fátima Cidade Jardim"}, "Fátima Cidade Jardim": {"ordem": 54, "grupo": "Interior", "proximo": "Jardim Guarapari"}, "Jardim Guarapari": {"ordem": 55, "grupo": "Interior", "proximo": "Lagoa Funda"}, "Lagoa Funda": {"ordem": 56, "grupo": "Interior", "proximo": "Portal"}, "Portal": {"ordem": 57, "grupo": "Interior", "proximo": "São José"}, "São José": {"ordem": 58, "grupo": "Interior", "proximo": ""}}, "ANCHIETA": {"Ubu": {"ordem": 1, "grupo": "Norte / divisa Guarapari", "proximo": "Parati"}, "Parati": {"ordem": 2, "grupo": "Norte / divisa Guarapari", "proximo": "Mãe-Bá"}, "Mãe-Bá": {"ordem": 3, "grupo": "Norte / divisa Guarapari", "proximo": "Recanto do Sol"}, "Recanto do Sol": {"ordem": 4, "grupo": "Norte / divisa Guarapari", "proximo": "Belo Horizonte"}, "Belo Horizonte": {"ordem": 5, "grupo": "Norte / divisa Guarapari", "proximo": "Chapada do A"}, "Chapada do A": {"ordem": 6, "grupo": "Norte / divisa Guarapari", "proximo": "Monteiro"}, "Monteiro": {"ordem": 7, "grupo": "Norte / divisa Guarapari", "proximo": "Inhaúma"}, "Inhaúma": {"ordem": 8, "grupo": "Norte / divisa Guarapari", "proximo": "Iriri"}, "Iriri": {"ordem": 9, "grupo": "Norte / divisa Guarapari", "proximo": "Santa Helena"}, "Santa Helena": {"ordem": 10, "grupo": "Norte / divisa Guarapari", "proximo": "Ponta dos Castelhanos"}, "Ponta dos Castelhanos": {"ordem": 11, "grupo": "Sede / litoral", "proximo": "Praia do Coqueiro"}, "Praia do Coqueiro": {"ordem": 12, "grupo": "Sede / litoral", "proximo": "Guanabara"}, "Guanabara": {"ordem": 13, "grupo": "Sede / litoral", "proximo": "Vila Samarco"}, "Vila Samarco": {"ordem": 14, "grupo": "Sede / litoral", "proximo": "Centro"}, "Centro": {"ordem": 15, "grupo": "Sede / litoral", "proximo": "Porto de Cima"}, "Porto de Cima": {"ordem": 16, "grupo": "Sede / litoral", "proximo": "Alvorada"}, "Alvorada": {"ordem": 17, "grupo": "Sede / litoral", "proximo": "Dom Helvécio"}, "Dom Helvécio": {"ordem": 18, "grupo": "Sede / litoral", "proximo": "João XXIII"}, "João XXIII": {"ordem": 19, "grupo": "Sede / litoral", "proximo": "Justiça"}, "Justiça": {"ordem": 20, "grupo": "Sede / litoral", "proximo": "Cantagalo"}, "Cantagalo": {"ordem": 21, "grupo": "Sede / litoral", "proximo": "Jabaquara"}, "Jabaquara": {"ordem": 22, "grupo": "Interior / Sul", "proximo": "Alto Pongal"}, "Alto Pongal": {"ordem": 23, "grupo": "Interior / Sul", "proximo": "Baixo Pongal"}, "Baixo Pongal": {"ordem": 24, "grupo": "Interior / Sul", "proximo": "São Mateus"}, "São Mateus": {"ordem": 25, "grupo": "Interior / Sul", "proximo": "Dois Irmãos"}, "Dois Irmãos": {"ordem": 26, "grupo": "Interior / Sul", "proximo": "Goembê"}, "Goembê": {"ordem": 27, "grupo": "Interior / Sul", "proximo": "Itaperoroma"}, "Itaperoroma": {"ordem": 28, "grupo": "Interior / Sul", "proximo": "Emboacica"}, "Emboacica": {"ordem": 29, "grupo": "Interior / Sul", "proximo": "Oliveira"}, "Oliveira": {"ordem": 30, "grupo": "Interior / Sul", "proximo": "Simpatia"}, "Simpatia": {"ordem": 31, "grupo": "Interior / Sul", "proximo": "Subaia"}, "Subaia": {"ordem": 32, "grupo": "Interior / Sul", "proximo": "Córrego da Prata"}, "Córrego da Prata": {"ordem": 33, "grupo": "Interior / Sul", "proximo": "São Lourenço"}, "São Lourenço": {"ordem": 34, "grupo": "Interior / Sul", "proximo": "Cabeça Quebrada"}, "Cabeça Quebrada": {"ordem": 35, "grupo": "Interior / Sul", "proximo": ""}}, "PIÚMA": {"Monte Aghá": {"ordem": 1, "grupo": "Norte / divisa Anchieta", "proximo": "Itaputanga"}, "Itaputanga": {"ordem": 2, "grupo": "Norte / divisa Anchieta", "proximo": "Portinho"}, "Portinho": {"ordem": 3, "grupo": "Norte / divisa Anchieta", "proximo": "Acaiaca"}, "Acaiaca": {"ordem": 4, "grupo": "Norte / divisa Anchieta", "proximo": "Jardim Maily"}, "Jardim Maily": {"ordem": 5, "grupo": "Norte / divisa Anchieta", "proximo": "Centro"}, "Centro": {"ordem": 6, "grupo": "Norte / divisa Anchieta", "proximo": "Niterói"}, "Niterói": {"ordem": 7, "grupo": "Norte / divisa Anchieta", "proximo": "Piuminas"}, "Piuminas": {"ordem": 8, "grupo": "Norte / divisa Anchieta", "proximo": "Jardim D'Água"}, "Jardim D'Água": {"ordem": 9, "grupo": "Norte / divisa Anchieta", "proximo": "Nova Esperança"}, "Nova Esperança": {"ordem": 10, "grupo": "Norte / divisa Anchieta", "proximo": "Lago Azul"}, "Lago Azul": {"ordem": 11, "grupo": "Norte / divisa Anchieta", "proximo": "União"}, "União": {"ordem": 12, "grupo": "Norte / divisa Anchieta", "proximo": "Céu Azul"}, "Céu Azul": {"ordem": 13, "grupo": "Norte / divisa Anchieta", "proximo": "Scherrer"}, "Scherrer": {"ordem": 14, "grupo": "Sul / interior", "proximo": "Nossa Senhora da Penha"}, "Nossa Senhora da Penha": {"ordem": 15, "grupo": "Sul / interior", "proximo": "Bairro das Flores"}, "Bairro das Flores": {"ordem": 16, "grupo": "Sul / interior", "proximo": "Jardim Mayli"}, "Jardim Mayli": {"ordem": 17, "grupo": "Sul / interior", "proximo": "Santa Rita"}, "Santa Rita": {"ordem": 18, "grupo": "Sul / interior", "proximo": "São João de Ibitiba"}, "São João de Ibitiba": {"ordem": 19, "grupo": "Sul / interior", "proximo": "Praia Doce"}, "Praia Doce": {"ordem": 20, "grupo": "Sul / interior", "proximo": "Ponte de Itabapoana"}, "Ponte de Itabapoana": {"ordem": 21, "grupo": "Sul / interior", "proximo": ""}}};

function normalizeRouteText(v){
  return String(v||'')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .trim().toUpperCase().replace(/\s+/g,' ');
}

const ROUTE_RANKS={};
const ROUTE_META_NORMALIZED={};
Object.entries(ROUTE_NEIGHBORHOODS).forEach(([city,list])=>{
  const cityKey=normalizeRouteText(city);
  ROUTE_RANKS[cityKey]={};
  ROUTE_META_NORMALIZED[cityKey]={};
  list.forEach((bairro,i)=>{
    const key=normalizeRouteText(bairro);
    if(!(key in ROUTE_RANKS[cityKey])) ROUTE_RANKS[cityKey][key]=i;
    const meta=ROUTE_META[city]?.[bairro]||{};
    ROUTE_META_NORMALIZED[cityKey][key]={ordem:i+1,grupo:meta.grupo||'',proximo:meta.proximo||''};
  });
});

function bairroRouteRank(city,bairro){
  const c=normalizeRouteText(city), b=normalizeRouteText(bairro);
  return ROUTE_RANKS[c]?.[b] ?? 999999;
}

function bairroRouteMeta(city,bairro){
  const c=normalizeRouteText(city), b=normalizeRouteText(bairro);
  return ROUTE_META_NORMALIZED[c]?.[b] || {ordem:null,grupo:'',proximo:''};
}

function isClosedCronStatus(value){
  const status=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  return status.includes('ENCERRAD');
}

function cronArea(v){
  if(typeof v==='number') return Number.isFinite(v)?v:0;
  let s=String(v??'').trim();
  if(!s) return 0;
  if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.');
  return parseFloat(s)||0;
}

function normalizeCronTeam(v){
  let t=String(v||'').trim().toUpperCase();
  if(t==='PRODUÇÃO' || t==='PRODUCAO') return 'PRODUCAO';
  if(t==='HH') return 'HH';
  return 'SEM_EQUIPE';
}

function cronModeAcceptsTeam(mode,value){
  const team=normalizeCronTeam(value);
  return mode==='UNIFICADO' || team===mode;
}

function cronTeamLabel(value){
  const team=normalizeCronTeam(value);
  return team==='PRODUCAO'?'PRODUÇÃO':team==='HH'?'HH':'SEM EQUIPE';
}

function cronSectorKey(x){
  let city=String(x.cidade||'NÃO INFORMADO').trim().toUpperCase();
  let sector=String(x.setor||'SEM SETOR').trim().toUpperCase();
  return {key:city+'|||'+sector,city,sector};
}

function cronStreetKey(value){
  let street=String(value||'SEM ENDEREÇO')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .trim().toUpperCase();
  // O endereço normalmente vem como "RUA, NÚMERO, COMPLEMENTO". Para a rota,
  // a rua é a parte anterior à primeira vírgula; assim números diferentes ficam juntos.
  street=(street.split(',')[0]||street).trim();
  return street||'SEM ENDEREÇO';
}

function addCronDays(date, businessOnly){
  let d=new Date(date.getTime());
  do{
    d.setDate(d.getDate()+1);
  }while(businessOnly && (d.getDay()===0 || d.getDay()===6));
  return d;
}

function normalizeStartDate(value,businessOnly){
  let d=value ? new Date(value+'T12:00:00') : new Date();
  d.setHours(12,0,0,0);
  if(businessOnly){
    while(d.getDay()===0 || d.getDay()===6) d.setDate(d.getDate()+1);
  }
  return d;
}

function formatCronDate(d){
  return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
}

function gerar(dados,opcoes={}){
  if(!Array.isArray(dados))throw new TypeError('dados deve ser uma lista de SS');
  const mode=String(opcoes.modo||'HH').toUpperCase();
  if(!['HH','PRODUCAO','UNIFICADO'].includes(mode))throw new Error('Modo inválido: HH, PRODUCAO ou UNIFICADO');
  const dailyLimit=cronArea(opcoes.limiteM2??80);
  if(dailyLimit<=0)throw new Error('Limite diário deve ser maior que zero');
  const maxSsPerDay=15;
  const businessOnly=opcoes.somenteDiasUteis!==false;
  const cityFilter=opcoes.cidades||[];
  if(opcoes.inicio&&(!/^\d{4}-\d{2}-\d{2}$/.test(opcoes.inicio)||!Number.isFinite(Date.parse(opcoes.inicio+'T12:00:00'))))throw new Error('Data inicial inválida');
  if(opcoes.inicio){
    const d=new Date(opcoes.inicio+'T12:00:00');
    const iso=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    if(iso!==opcoes.inicio)throw new Error('Data inicial inválida');
  }
  const startDate=normalizeStartDate(opcoes.inicio,businessOnly);
  const scheduled=new Set((opcoes.ssProgramadas||[]).map(ss=>String(ss).trim()));
  const seen=new Set();
  const DATA=dados.map(row=>{
    if(!row||typeof row!=='object')throw new Error('Registro de SS inválido');
    const ss=String(row.ss||'').trim();
    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))throw new Error('Número da SS inválido: '+ss);
    if(seen.has(ss))throw new Error('SS repetida: '+ss);
    seen.add(ss);return {...row,ss};
  });
  let citySet=new Set((Array.isArray(cityFilter)?cityFilter:[cityFilter]).filter(Boolean).map(x=>String(x).trim().toUpperCase()));
  let jobs=DATA
    .filter(x=>!scheduled.has(x.ss) && cronModeAcceptsTeam(mode,x.equipe) && !isClosedCronStatus(x.status_ss) && cronArea(x.area)>0 &&
      (!citySet.size || citySet.has(String(x.cidade||'').trim().toUpperCase())))
    .map(x=>({...x,_area:cronArea(x.area),_team:normalizeCronTeam(x.equipe)}));

  let sectorMap=new Map();
  jobs.forEach(x=>{
    let s=cronSectorKey(x);
    if(!sectorMap.has(s.key)) sectorMap.set(s.key,{...s,area:0,ss:[]});
    let g=sectorMap.get(s.key);
    g.area+=x._area;
    g.ss.push(x);
  });

  let sectors=[...sectorMap.values()]
    .sort((a,b)=>b.ss.length-a.ss.length || b.area-a.area || a.city.localeCompare(b.city,'pt-BR') || a.sector.localeCompare(b.sector,'pt-BR',{numeric:true}));

  // Dentro de cada setor, segue a ordem de proximidade dos bairros fornecida pelo usuário.
  // Se o bairro não existir na lista de rota, ele vai para o final do setor.
  sectors.forEach(g=>g.ss.sort((a,b)=>{
    let ra=bairroRouteRank(g.city,a.bairro);
    let rb=bairroRouteRank(g.city,b.bairro);
    return ra-rb
      || String(a.bairro||'').localeCompare(String(b.bairro||''),'pt-BR')
      || cronStreetKey(a.endereco).localeCompare(cronStreetKey(b.endereco),'pt-BR',{numeric:true})
      || String(a._team).localeCompare(String(b._team),'pt-BR')
      || b._area-a._area
      || String(a.ss).localeCompare(String(b.ss),'pt-BR',{numeric:true});
  }));

  let rows=[];
  let day=1;
  let date=new Date(startDate.getTime());
  let used=0;
  let currentDayRows=[];

  function closeDay(){
    if(!currentDayRows.length) return;
    currentDayRows.forEach(r=>r.dayTotal=used);
    rows.push(...currentDayRows);
    currentDayRows=[];
    used=0;
    day++;
    date=addCronDays(date,businessOnly);
  }


  // CGM_CRONOGRAMA_OTIMIZADO_V1

  sectors.forEach(group=>{

    let ruas=[];

    group.ss.forEach(job=>{
      const bairro=normalizeRouteText(job.bairro);
      const key=bairro+'|||'+cronStreetKey(job.endereco);
      let g=ruas[ruas.length-1];

      if(!g||g.key!==key){
        g={key,bairro,area:0,jobs:[]};
        ruas.push(g);
      }

      g.jobs.push(job);
      g.area+=job._area;
    });

    // Mantem a mesma rua junta sempre que couber.
    let pendentes=[];

    for(const rua of ruas){
      let bloco={bairro:rua.bairro,area:0,jobs:[]};

      for(const job of rua.jobs){
        if(bloco.jobs.length&&(
          bloco.jobs.length>=maxSsPerDay||
          bloco.area+job._area>dailyLimit+0.000001
        )){
          pendentes.push(bloco);
          bloco={bairro:rua.bairro,area:0,jobs:[]};
        }

        bloco.jobs.push(job);
        bloco.area+=job._area;
      }

      if(bloco.jobs.length)
        pendentes.push(bloco);
    }

    function adicionar(bloco){
      for(const job of bloco.jobs){
        currentDayRows.push({
          ...job,
          cronDay:day,
          cronDate:new Date(date.getTime()),
          cronCity:group.city,
          cronSector:group.sector,
          overLimit:job._area>dailyLimit
        });

        used+=job._area;
      }
    }

    while(pendentes.length){

      // A primeira rua da rota mantem sua prioridade.
      const primeiro=pendentes.shift();

      adicionar(primeiro);

      if(used>dailyLimit){
        closeDay();
        continue;
      }

      // Busca alternativas nos proximos bairros.
      const bairros=new Set([primeiro.bairro]);
      const candidatos=[];

      for(const g of pendentes.slice(0,45)){
        if(!bairros.has(g.bairro)&&bairros.size>=3)
          break;

        bairros.add(g.bairro);
        candidatos.push(g);
      }

      const estrategias=[
        [...candidatos].sort((a,b)=>b.area-a.area),
        [...candidatos].sort((a,b)=>
          b.area/b.jobs.length-a.area/a.jobs.length
        ),
        candidatos
      ];

      let melhor={area:used,lista:[]};

      for(const ordem of estrategias){

        let area=used;
        let quantidade=currentDayRows.length;
        let escolhidos=[];

        for(const g of ordem){

          if(quantidade+g.jobs.length>maxSsPerDay)
            continue;

          if(area+g.area>dailyLimit+0.000001)
            continue;

          escolhidos.push(g);
          quantidade+=g.jobs.length;
          area+=g.area;
        }

        if(area>melhor.area+0.000001)
          melhor={area,lista:escolhidos};
      }

      const selecionados=new Set(melhor.lista);

      // Exibe a programacao na ordem original da rota.
      for(const g of pendentes){
        if(selecionados.has(g))
          adicionar(g);
      }

      pendentes=pendentes.filter(
        g=>!selecionados.has(g)
      );

      closeDay();
    }
  });

  closeDay();

  let totalArea=jobs.reduce((s,x)=>s+x._area,0);
  let days=rows.length ? Math.max(...rows.map(r=>r.cronDay)) : 0;
  let topSector=sectors[0]||{city:'—',sector:'—',area:0,ss:[]};
  let noArea=DATA.filter(x=>cronModeAcceptsTeam(mode,x.equipe) &&
    !isClosedCronStatus(x.status_ss) && cronArea(x.area)<=0 &&
    (!citySet.size || citySet.has(String(x.cidade||'').trim().toUpperCase()))).length;
  let closedExcluded=DATA.filter(x=>cronModeAcceptsTeam(mode,x.equipe) && isClosedCronStatus(x.status_ss) &&
    (!citySet.size || citySet.has(String(x.cidade||'').trim().toUpperCase()))).length;
  let withoutTeam=jobs.filter(x=>x._team==='SEM_EQUIPE').length;

  rows.forEach(row=>{const d=row.cronDate;row.dataProgramada=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')});
  const team=mode==='UNIFICADO'?'HH/PRODUÇÃO':mode==='PRODUCAO'?'PRODUÇÃO':'HH';
  return {mode,team,jobs,sectors,rows,totalArea,days,topSector,noArea,closedExcluded,withoutTeam,dailyLimit,maxSsPerDay};
}


return Object.freeze({gerar,rotuloEquipe:cronTeamLabel,formatarData:formatCronDate});
});
