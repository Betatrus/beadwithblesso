import { createHash } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireNeonAuth } from "@/integration-neon/auth-middleware";
import { getDatabase } from "@/integration-neon/db.server";

async function assertStaff(userId:string){const sql=getDatabase();const rows=await sql`SELECT 1 FROM public.user_roles WHERE user_id=${userId} LIMIT 1`;if(!rows.length)throw new Error("Staff access is required.");}
function cloudinaryConfig(){const cloudName=process.env.CLOUDINARY_CLOUD_NAME;const apiKey=process.env.CLOUDINARY_API_KEY;const secret=process.env.CLOUDINARY_API_SECRET;if(!cloudName||!apiKey||!secret)throw new Error("Cloudinary is not configured yet.");return{cloudName,apiKey,secret};}
function sign(params:Record<string,string>,secret:string){const canonical=Object.entries(params).filter(([,value])=>value!=="").sort(([a],[b])=>a.localeCompare(b)).map(([key,value])=>key+"="+value).join("&");return createHash("sha1").update(canonical+secret).digest("hex");}

export const cloudinaryUploadDetails=createServerFn({method:"POST"}).middleware([requireNeonAuth]).handler(async({context})=>{await assertStaff(context.userId);const{cloudName,apiKey,secret}=cloudinaryConfig();const timestamp=Math.floor(Date.now()/1000).toString();const folder="beadwithblesso/products";return{cloudName,apiKey,timestamp,folder,signature:sign({folder,timestamp},secret)};});

export const deleteCloudinaryImage=createServerFn({method:"POST"}).middleware([requireNeonAuth]).inputValidator((value:unknown)=>z.object({publicId:z.string().min(10).max(300).regex(/^beadwithblesso\/products\/[A-Za-z0-9_/-]+$/)}).parse(value)).handler(async({data,context})=>{await assertStaff(context.userId);const{cloudName,apiKey,secret}=cloudinaryConfig();const timestamp=Math.floor(Date.now()/1000).toString();const signature=sign({public_id:data.publicId,timestamp},secret);const body=new URLSearchParams({public_id:data.publicId,timestamp,api_key:apiKey,signature});const response=await fetch("https://api.cloudinary.com/v1_1/"+cloudName+"/image/destroy",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body,signal:AbortSignal.timeout(15000)});const result=await response.json().catch(()=>({}));if(!response.ok||result.result!=="ok"&&result.result!=="not found")throw new Error("Image could not be deleted from Cloudinary.");return{ok:true};});
