/* Cópia de segurança: só exporta. Não há importação, para ninguém substituir os dados por engano. */
import { pegar } from './dados';

const APP = 'pit-wall-legends';

export const montarBackup = () => ({ app: APP, versao: 1, exportadoEm: new Date().toISOString(), ...pegar() });
