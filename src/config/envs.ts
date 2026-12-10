import 'dotenv/config';
import Joi from 'joi';
const {value,error}=Joi.object({
 NATS_SERVERS:Joi.string().required(), PAYMENTS_URL:Joi.string().uri().required(),
 PAYMENTS_INTERNAL_KEY:Joi.string().min(20).required(),
 RESEND_API_KEY:Joi.string().allow('').optional(), MAIL_FROM:Joi.string().allow('').optional()
}).unknown(true).validate(process.env);
if(error) throw error;
export const envs={natsServers:String(value.NATS_SERVERS).split(',').map(x=>x.trim()),paymentsUrl:String(value.PAYMENTS_URL),paymentsKey:String(value.PAYMENTS_INTERNAL_KEY),mailKey:value.RESEND_API_KEY as string|undefined,mailFrom:value.MAIL_FROM as string|undefined};
