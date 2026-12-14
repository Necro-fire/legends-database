/* Banco na nuvem (Firebase Firestore) que guarda só as marcas e configurações do dono, para não se perderem
   se o app for apagado e instalado de novo. Estes dois valores NÃO são segredo: o Firebase foi feito para
   que fiquem no código do app. A proteção está nas regras do banco (arquivo firestore.rules).
   Enquanto estiverem vazios, o backup na nuvem fica desligado. Passo a passo no LEIAME. */
export const FIREBASE = {
  projectId: '',
  apiKey: '',
};
