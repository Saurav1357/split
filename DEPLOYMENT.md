# Vercel Deployment Guide

This guide will help you deploy your Split app to Vercel.

## Prerequisites

1. A Vercel account (sign up at [vercel.com](https://vercel.com))
2. Your project pushed to a Git repository (GitHub, GitLab, or Bitbucket)
3. Clerk account with API keys
4. Neon Database connection string

## Step 1: Prepare Your Repository

Make sure your code is committed and pushed to your Git repository:

```bash
git add .
git commit -m "Prepare for Vercel deployment"
git push origin main
```

## Step 2: Deploy to Vercel

### Option A: Deploy via Vercel Dashboard (Recommended)

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click **"Add New Project"**
3. Import your Git repository
4. **IMPORTANT**: Before clicking Deploy, go to **Environment Variables** and add your variables first (see Step 3)
5. Vercel will auto-detect Next.js - click **"Deploy"**
6. **DO NOT** add environment variables during the first build - add them before deploying

### Option B: Deploy via Vercel CLI

1. Install Vercel CLI globally:
   ```bash
   npm i -g vercel
   ```

2. Login to Vercel:
   ```bash
   vercel login
   ```

3. Deploy your project (preview):
   ```bash
   vercel
   ```

4. For production deployment:
   ```bash
   vercel --prod
   ```

### ⚠️ Avoiding Deployment Loops

To prevent deployment loops:
- **Add environment variables BEFORE the first deployment** (in dashboard: Settings → Environment Variables)
- If deployment gets stuck, cancel it and add env vars first, then redeploy
- Don't add environment variables during an active build
- Make sure all required env vars are present before deploying

## Step 3: Configure Environment Variables

After deploying, you need to add your environment variables in Vercel:

1. Go to your project dashboard on Vercel
2. Navigate to **Settings** → **Environment Variables**
3. Add the following environment variables:

### Required Environment Variables

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
DATABASE_URL=postgresql://...
```

### How to Get Your Keys

#### Clerk Keys:
1. Go to [clerk.com](https://clerk.com) and sign in
2. Select your application
3. Go to **API Keys** in the sidebar
4. Copy:
   - **Publishable Key** → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - **Secret Key** → `CLERK_SECRET_KEY`

#### Neon Database URL:
1. Go to [neon.tech](https://neon.tech) and sign in
2. Select your project
3. Go to **Connection Details**
4. Copy the connection string → `DATABASE_URL`

### Adding Environment Variables in Vercel

1. In your Vercel project dashboard, go to **Settings** → **Environment Variables**
2. Click **Add New**
3. Add each variable:
   - **Key**: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - **Value**: Your Clerk publishable key
   - **Environment**: Select all (Production, Preview, Development)
4. Repeat for all environment variables

## Step 4: Configure Clerk for Production

1. In your Clerk dashboard, go to **Configure** → **Domains**
2. Add your Vercel domain (e.g., `your-app.vercel.app`)
3. Update the **Allowed Origins** if needed

## Step 5: Redeploy

After adding environment variables:

1. Go to **Deployments** tab in Vercel
2. Click the three dots (⋯) on the latest deployment
3. Click **Redeploy**
4. Or push a new commit to trigger automatic redeployment

## Step 6: Verify Deployment

1. Visit your Vercel URL (e.g., `https://your-app.vercel.app`)
2. Test the sign-in functionality
3. Verify database connections work

## Troubleshooting

### Deployment Gets Stuck in a Loop
- **Cancel the current deployment** in Vercel dashboard
- Go to **Settings** → **Environment Variables** and add ALL required variables
- Make sure variables are added for **all environments** (Production, Preview, Development)
- After adding variables, click **Redeploy** or push a new commit
- Never add environment variables while a build is in progress

### Build Fails
- Check the build logs in Vercel dashboard
- Ensure all dependencies are in `package.json`
- Verify Node.js version (should be 18.x or 20.x)
- Make sure `next.config.mjs` exists (not `next.config.js`)

### Environment Variables Not Working
- Make sure variables are added for the correct environment (Production/Preview/Development)
- Redeploy after adding new environment variables
- Check variable names match exactly (case-sensitive)

### Database Connection Issues
- Verify `DATABASE_URL` is correct
- Check if your Neon database allows connections from Vercel IPs
- Ensure SSL is enabled in connection string

### Clerk Authentication Issues
- Verify Clerk domain is configured correctly
- Check that `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are set
- Ensure Clerk dashboard has your Vercel domain whitelisted

## Custom Domain (Optional)

1. In Vercel dashboard, go to **Settings** → **Domains**
2. Add your custom domain
3. Follow DNS configuration instructions
4. Update Clerk dashboard with your custom domain

## Continuous Deployment

Vercel automatically deploys when you push to your main branch. Each push creates a new deployment preview.

## Need Help?

- [Vercel Documentation](https://vercel.com/docs)
- [Next.js Deployment](https://nextjs.org/docs/deployment)
- [Clerk Documentation](https://clerk.com/docs)

