import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
export type AuthUser={id:string;role:string};
declare global { namespace Express { interface Request { user?: AuthUser } } }
const secret=process.env.JWT_SECRET || 'local-development-secret-change-me';
export function signToken(user:AuthUser){return jwt.sign(user,secret,{expiresIn:'2h'});}
export function auth(req:Request,res:Response,next:NextFunction){const h=req.headers.authorization;if(!h?.startsWith('Bearer '))return res.status(401).json({error:'Authentication required'});try{req.user=jwt.verify(h.slice(7),secret) as AuthUser;next();}catch{return res.status(401).json({error:'Invalid or expired token'});}}
export function allow(...roles:string[]){return (req:Request,res:Response,next:NextFunction)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({error:'Insufficient permissions'});next();};}
