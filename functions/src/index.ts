/*
 * Secure callable checkout:
 * - Verifies every product is still available inside a Firestore transaction.
 * - Reads the delivery fee from storeSettings/general (PKR).
 * - Creates order and marks each one-off shoe as reserved.
 * Payment gateway capture is intentionally not implemented in this starter.
 */
import {onCall,HttpsError} from "firebase-functions/v2/https";
import {initializeApp} from "firebase-admin/app";
import {getFirestore,FieldValue} from "firebase-admin/firestore";
initializeApp();
const db=getFirestore();
export const placeOrder=onCall({region:"asia-south1"},async req=>{
 const {customer,productIds,paymentMethod}=req.data||{};
 if(!customer?.name||!customer?.phone||!customer?.city||!customer?.address||!Array.isArray(productIds)||!productIds.length)
  throw new HttpsError("invalid-argument","Complete customer and product details are required.");
 if(!["Cash on Delivery","Bank Transfer","JazzCash","Easypaisa"].includes(paymentMethod))
  throw new HttpsError("invalid-argument","Unsupported payment method.");
 const settings=await db.doc("storeSettings/general").get();
 const deliveryFee=Number(settings.data()?.deliveryFee??250);
 const order=db.collection("orders").doc();
 await db.runTransaction(async tx=>{
  const refs=productIds.map((id:string)=>db.collection("products").doc(String(id)));
  const snaps=await Promise.all(refs.map(r=>tx.get(r)));
  if(snaps.some(s=>!s.exists||s.data()?.status!=="available"))
   throw new HttpsError("failed-precondition","A selected pair is no longer available.");
  const items=snaps.map(s=>({productId:s.id,title:s.data()?.title,price:Number(s.data()?.price||0),size:s.data()?.size}));
  const subtotal=items.reduce((n,p)=>n+p.price,0);
  snaps.forEach(s=>tx.update(s.ref,{status:"reserved",reservedAt:FieldValue.serverTimestamp()}));
  tx.set(order,{customer,items,subtotal,deliveryFee,total:subtotal+deliveryFee,paymentMethod,status:"pending",createdAt:FieldValue.serverTimestamp()});
 });
 return {orderId:order.id};
});
