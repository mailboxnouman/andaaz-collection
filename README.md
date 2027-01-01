# SOLE ARCHIVE — mobile-first thrift shoe store

A vanilla HTML/CSS/JavaScript storefront with Firebase Authentication, Firestore, Storage and a callable Cloud Function.

## What changed in this revision
- Both brand and review marquees are duplicated for seamless continuous loops. The “KIND WORDS” label has been removed.
- Filter headings are bold; checkbox labels are aligned; filter choices use a two-column grid.
- Size-strip scrollbar is hidden while horizontal touch scrolling remains enabled.
- Product cards open a dedicated detail view on the same page. The URL receives `?product=DOCUMENT_ID`, so each pair has a shareable direct link for Instagram ads.
- Product detail includes thumbnails for all uploaded images. The home product card rotates through uploaded images automatically.
- Cart rows now show product photos, and subtotal, delivery and grand total are visible.
- Delivery fee is editable in Admin → Settings and stored in `storeSettings/general`.
- Instagram profile embed attempt plus a direct profile link fallback.
- Admin has simplified tabs and responsive product form/list.
- Code comments and Firestore schema documentation included.

## Firebase setup
1. Create a Firebase project and Web App.
2. Enable Authentication → Email/Password; create your admin login in Firebase Authentication.
3. Create Firestore and Storage.
4. Copy the Web App configuration into `assets/js/firebase.js`.
5. Replace `REPLACE_WITH_ADMIN_EMAIL` in `firestore.rules` and `storage.rules`.
6. Deploy rules: `firebase deploy --only firestore:rules,storage`.
7. Install Cloud Functions dependencies from `functions/`, build and deploy: `npm install`, `npm run build`, `firebase deploy --only functions`.
8. Cloud Functions deployment requires the Firebase Blaze billing plan. Review Firebase pricing and configure budget alerts before deployment.
9. Add your GitHub Pages domain in Firebase Authentication → Authorized domains.

## Firestore schema

### products/{productId}
`title:string`, `brand:string`, `category:string`, `size:string`, `condition:string`,
`price:number`, `originalPrice:number`, `status:"available"|"sold"|"hidden"|"reserved"`,
`description:string`, `imageUrls:string[]`, `createdAt:timestamp`, `updatedAt:timestamp`.

Every shoe is a separate one-off listing. Do not model a thrift shoe as a quantity-based product with multiple sizes.

### storeSettings/general
`deliveryFee:number` (PKR), `updatedAt:timestamp`.

### orders/{orderId}
`customer:{name,phone,city,address}`, `items:array`, `subtotal:number`,
`deliveryFee:number`, `total:number`, `paymentMethod:string`,
`status:"pending"|"confirmed"|"cancelled"`, `createdAt:timestamp`.

### reviews/{reviewId}
`name:string`, `city:string`, `product:string`, `rating:number`,
`text:string`, `createdAt:timestamp`.

## Direct product URL for an Instagram ad
After publishing a product, open it from the storefront. The address bar will show:
`https://YOUR-DOMAIN/?product=FIRESTORE_DOCUMENT_ID`
Use that exact URL in the Instagram ad destination.

## Important launch notes
- Change the WhatsApp number in `assets/js/store.js` (`923001234567`) to the shop's number, country code only.
- Instagram may refuse to render profile pages inside iframes because of its own embedding restrictions. The external profile link is the reliable fallback.
- The sample products and stock photo are demonstration content. Upload real, accurate photos of each shoe from several angles.
- Checkout currently supports Cash on Delivery and manual Bank Transfer/JazzCash/Easypaisa requests. It does not charge a card or automatically verify manual payments. A payment provider integration and webhook are needed for online card/wallet collection.
- Inventory is reserved at order placement. Add a scheduled expiry/release workflow before production if pending orders may be abandoned.
- Review your Firestore and Storage rules carefully before accepting real orders.
# andaaz-collection
