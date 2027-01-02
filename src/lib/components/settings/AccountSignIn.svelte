<script lang="ts">
    import { push } from '@keenmate/svelte-spa-router';
    import { googleAccountService, safeExec } from '../../services/account/google-account.service';
    import { preventDefault } from '../../utils/event.helper';
    import TermsOfUseDialog from '../common/TermsOfUseDialog.svelte';

    const TERMS_KEY = 'ltcms-terms-accepted';

    let agreed = $state(localStorage.getItem(TERMS_KEY) === 'true');
    let showTerms = $state(false);

    function remember() {
        localStorage.setItem(TERMS_KEY, String(agreed));
    }

    function signIn() {
        return safeExec(async () => {
            await googleAccountService.signInToAccount();
            if (await googleAccountService.signInToProject()) {
                void push('/');
            }
        }, 'Could not sign in with Google');
    }
</script>

<div class="sign-in content-64">
    <button type="button" class="no-wrap" disabled={!agreed} onclick={signIn}>
        <i class="bx bxl-google"></i> Sign in with Google
    </button>
    <label>
        <input type="checkbox" bind:checked={agreed} onchange={remember} />
        I agree to the <a href="#/" onclick={preventDefault(() => showTerms = true)}>Terms of Use</a>
    </label>
</div>

<TermsOfUseDialog bind:open={showTerms} />

<style lang="scss">
    h1 {
        letter-spacing: .3rem;
    }
    
    .sign-in {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 1.5rem;
        margin-bottom: 1rem;
    }
</style>
