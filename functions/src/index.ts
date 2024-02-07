import * as functions from "firebase-functions";
// import * as admin from 'firebase-admin';
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from "firebase-admin/firestore";
import axios from 'axios';
import * as crypto from 'crypto';
import { URL } from 'url';
import { ParsedQs } from "qs";
// import { defineSecret } from "firebase-functions/params";
import { onCall, onRequest } from "firebase-functions/v2/https";

// // Start writing functions
// // https://firebase.google.com/docs/functions/typescript
//
// export const helloWorld = functions.https.onRequest((request, response) => {
//   functions.logger.info("Hello logs!", {structuredData: true});
//   response.send("Hello from Firebase!");
// });

const zoomHost = process.env.ZM_HOST || 'https://zoom.us';


initializeApp();

const firestore = getFirestore();


// admin.initializeApp();
// if (!process.env.ZM_CLIENT_ID || !process.env.ZM_REDIRECT_URL) {
//     throw Error("ZM_CLIENT_ID and ZM_REDIRECT_URL need to be set");
// }

// const ZM_CLIENT_ID = defineSecret('ZM_CLIENT_ID');
// const ZM_CLIENT_SECRET = defineSecret('ZM_CLIENT_SECRET');

// returns a random string of format fmt
const rand = (fmt: BufferEncoding | undefined, depth = 32) => crypto.randomBytes(depth).toString(fmt);

// returns a base64 encoded url
const base64URL = (s: Buffer) =>
    s.toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

const getDeeplink = async (token: String) => {
    const { data } = await axios({
        method: 'POST',
        baseURL: zoomHost,
        url: '/v2/zoomapp/deeplink',
        data: {
            action: JSON.stringify({
                url: '/',
                role_name: 'Owner',
                verified: 1,
                role_id: 0,
            }),
        },
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    return data.deeplink;
};

const getToken = async (code: string, verifier: string) => {

    const { data } = await axios({
        method: 'POST',
        baseURL: zoomHost,
        url: '/oauth/token',
        data: new URLSearchParams({
            code,
            redirect_uri: process.env.ZM_REDIRECT_URL!,
            code_verifier: verifier,
            grant_type: 'authorization_code',
        }).toString(),
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        auth: {
            // username: ZM_CLIENT_ID.value(),
            // password: ZM_CLIENT_SECRET.value(),
            username: process.env.ZM_CLIENT_ID!,
            password: process.env.ZM_CLIENT_SECRET!,
        },
    });

    return data.access_token;
};

const checkQuery = (name: string, val: string | string[] | ParsedQs | ParsedQs[] | undefined, res: functions.Response<any>, type = 'string') => {
    const isValid = (val && typeof val === type);
    if (!isValid) res.status(400).send(`required query parameter "${name}" was not found`);
    return isValid;
};

export const install = onCall(async (req) => {

    // if (!context.auth) {
    //     console.log("context.auth not defined. Setting to `test`.")
    //     // @ts-ignore
    //     context.auth = { uid: 'test' };
    // } else {
    //     console.log(`auth: ${JSON.stringify(context.auth)}`);
    // }
    console.log(`auth: ${JSON.stringify(req.auth)}`);

    // generate a random state and verifier
    const state = `${rand('base64')}:${req.auth!.uid}`;
    const verifier = rand('ascii');

    // create a code challenge using the S256 method
    const digest = crypto
        .createHash('sha256')
        .update(verifier)
        .digest('base64')
        .toString();

    const challenge = base64URL(Buffer.from(digest));

    // get the Firebase UID for later
    const uid = req.auth!.uid;

    // build our request to the Zoom OAuth authorization API
    const url = new URL('/oauth/authorize', zoomHost);


    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', process.env.ZM_CLIENT_ID!);
    url.searchParams.set('redirect_uri', process.env.ZM_REDIRECT_URL!);
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('state', state);

    // Store our unique state and verifier at this UID
    await firestore
        .collection('users')
        .doc(uid)
        .set({
            state,
            verifier,
        });

    console.log('url.href=', url.href);

    return url.href;
});

export const redirectURL = onRequest(
    { cors: true },
    async (req, res) => {
        // res.set('Access-Control-Allow-Origin', '*');
        const code = req.query.code;
        const stateQuery = req.query.state;

        // make sure we were passed valid code and state values
        if (!checkQuery('code', code, res)) return;
        if (!checkQuery('state', stateQuery, res)) return;

        // state query follows the format [state]:[firebase uid]
        // we need to split it to get both

        const splitQuery = (<string>stateQuery).split(':');
        if (splitQuery.length !== 2) {
            res.status(500).send('Firebase UID not found in state');
            return;
        }

        const uid = splitQuery[1];


        try {
            // get our state and verifier stored in firestore
            const doc = await firestore
                .collection('users')
                .doc(uid)
                .get();

            const state = doc.get('state');
            const verifier = doc.get('verifier');

            // check that we were passed valid state and verifier queries
            if (!state || stateQuery !== state) {
                res.status(400).send('invalid state parameter')
                return;
            }

            if (!verifier) {
                res.status(500).send('invalid code verifier');
                return;
            }

            // use our code and verifier to get a token
            const accessToken = await getToken(<string>code, verifier);

            // use our access token to get a deeplink
            const deeplink = await getDeeplink(accessToken);

            // open our app in Zoom
            res.redirect(deeplink);
        } catch (e: any) {
            res.status(500).send(JSON.stringify(e, null, 2));
            return;
        }
    });

// Take the text parameter passed to this HTTP endpoint and insert it into
// Firestore under the path /messages/:documentId/original
export const addmessage = onRequest(async (req, res) => {
    // Grab the text parameter.
    const original = req.query.text;
    // Push the new message into Firestore using the Firebase Admin SDK.
    const writeResult = await getFirestore()
        .collection("messages")
        .add({ original: original });
    // Send back a message that we've successfully written the message
    res.json({ result: `Message with ID: ${writeResult.id} added.` });
});

export const webhook = onRequest(async (req, res) => {
    
})