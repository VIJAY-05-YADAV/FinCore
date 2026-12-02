import 'dotenv/config'; import {app} from './app';
const port=Number(process.env.PORT||4000);const server=app.listen(port,()=>console.log(`FinCore API listening on ${port}`));
process.on('SIGTERM',()=>server.close(async()=>{const {prisma}=await import('./db');await prisma.$disconnect();}));
